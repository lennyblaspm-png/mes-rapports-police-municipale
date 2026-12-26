import { and, count, desc, eq, isNull, like, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { attachments, reportCounters, reports, users } from "@/db/schema";
import { parisYear } from "../dates";
import type { CurrentUser } from "../session";
import { KINDS } from "./kinds";
import type { Kind, Status } from "./types";
import {
  buildSearchText,
  normalizeForSearch,
  summarize,
  type FieldErrors,
  type ParsedReport,
} from "./validate";

export type Report = typeof reports.$inferSelect;
export type Video = { id: string; fileName: string; size: number; mimeType: string };
export type ReportDetail = Report & {
  authorName: string;
  reviewerName: string | null;
  video: Video | null;
};

type Author = Pick<CurrentUser, "id" | "isDemo">;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export class FieldError extends Error {
  constructor(readonly fields: FieldErrors) {
    super("Champs refusés");
  }
}

/* ---------- Droits ---------- */

type Rights = Pick<Report, "authorId" | "status">;

export const canRead = (report: Rights, user: CurrentUser) =>
  report.authorId === user.id || user.isReviewer || user.isDirection;

export const canEdit = (report: Rights, user: CurrentUser) =>
  report.authorId === user.id && report.status !== "valide";

/** Personne ne valide son propre rapport. */
export const canReview = (report: Rights, user: CurrentUser) =>
  user.isReviewer && report.authorId !== user.id;

export const canDelete = (report: Rights, user: CurrentUser) =>
  user.isReviewer || canEdit(report, user);

/** Identifie la version affichée, pour ne pas valider un texte modifié entre-temps. */
export const versionOf = (report: Pick<Report, "createdAt" | "editedAt">) =>
  (report.editedAt ?? report.createdAt).toISOString();

/* ---------- Écriture ---------- */

async function nextReference(tx: Tx, kind: Kind, isDemo: boolean): Promise<string> {
  const series = `${KINDS[kind].code}-${parisYear(new Date())}`;
  const [counter] = await tx
    .insert(reportCounters)
    .values({ scope: isDemo ? `demo:${series}` : series, lastNumber: 1 })
    .onConflictDoUpdate({
      target: reportCounters.scope,
      set: { lastNumber: sql`${reportCounters.lastNumber} + 1` },
    })
    .returning({ value: reportCounters.lastNumber });
  return `${series}-${String(counter.value).padStart(4, "0")}`;
}

function columnsOf(reference: string, kind: Kind, parsed: ParsedReport) {
  const { identity, answers, occurredAt } = parsed;
  return {
    agentName: identity.nom,
    rio: identity.rio,
    grade: identity.grade,
    occurredAt,
    answers,
    summary: summarize(kind, answers),
    searchText: buildSearchText(reference, kind, identity, answers),
  };
}

async function linkVideo(tx: Tx, ownerId: string, reportId: string, videoId: string | null) {
  await tx
    .delete(attachments)
    .where(
      and(
        eq(attachments.reportId, reportId),
        videoId ? ne(attachments.id, videoId) : undefined,
      ),
    );
  if (!videoId) return;
  const [linked] = await tx
    .update(attachments)
    .set({ reportId })
    .where(
      and(
        eq(attachments.id, videoId),
        eq(attachments.ownerId, ownerId),
        eq(attachments.complete, true),
        or(isNull(attachments.reportId), eq(attachments.reportId, reportId)),
      ),
    )
    .returning({ id: attachments.id });
  if (!linked) {
    throw new FieldError({ video: "La vidéo n’est plus disponible. Envoyez-la à nouveau." });
  }
}

async function rememberIdentity(tx: Tx, userId: string, parsed: ParsedReport) {
  const { nom, rio, grade } = parsed.identity;
  await tx.update(users).set({ agentName: nom, rio, grade }).where(eq(users.id, userId));
}

async function overwrite(tx: Tx, report: Report, parsed: ParsedReport): Promise<Report> {
  await linkVideo(tx, report.authorId, report.id, parsed.videoId);
  await rememberIdentity(tx, report.authorId, parsed);
  const [updated] = await tx
    .update(reports)
    .set({
      ...columnsOf(report.reference, report.kind, parsed),
      status: "depose",
      editedAt: new Date(),
    })
    .where(eq(reports.id, report.id))
    .returning();
  return updated;
}

/**
 * `requestedId` est choisi par le navigateur : si la réponse s'est perdue et
 * que l'agent renvoie le formulaire, on complète le même rapport au lieu d'en
 * créer un second.
 */
export async function createReport(
  author: Author,
  kind: Kind,
  parsed: ParsedReport,
  requestedId: string | null,
): Promise<Report> {
  return db.transaction(async (tx) => {
    let id = requestedId;
    if (id) {
      const [existing] = await tx.select().from(reports).where(eq(reports.id, id)).for("update");
      if (existing) {
        const sameReport =
          existing.authorId === author.id && existing.kind === kind && existing.status !== "valide";
        if (sameReport) return overwrite(tx, existing, parsed);
        id = null;
      }
    }
    const reference = await nextReference(tx, kind, author.isDemo);
    const [created] = await tx
      .insert(reports)
      .values({
        ...(id ? { id } : {}),
        ...columnsOf(reference, kind, parsed),
        reference,
        kind,
        authorId: author.id,
        isDemo: author.isDemo,
      })
      .returning();
    await linkVideo(tx, author.id, created.id, parsed.videoId);
    await rememberIdentity(tx, author.id, parsed);
    return created;
  });
}

/** `null` si le rapport n'est plus modifiable par cet agent. */
export async function editReport(
  id: string,
  user: CurrentUser,
  parse: (kind: Kind) => ParsedReport,
): Promise<Report | null> {
  return db.transaction(async (tx) => {
    const [report] = await tx.select().from(reports).where(eq(reports.id, id)).for("update");
    if (!report || !canEdit(report, user)) return null;
    return overwrite(tx, report, parse(report.kind));
  });
}

export type ReviewAction = "valider" | "renvoyer" | "rouvrir";
export type ReviewOutcome = "ok" | "refuse" | "modifie";

export async function reviewReport(
  id: string,
  reviewer: CurrentUser,
  action: ReviewAction,
  note: string | null,
  seenVersion: string,
): Promise<ReviewOutcome> {
  return db.transaction(async (tx) => {
    const [report] = await tx.select().from(reports).where(eq(reports.id, id)).for("update");
    if (!report || report.isDemo !== reviewer.isDemo || !canReview(report, reviewer)) return "refuse";
    const expected: Status = action === "rouvrir" ? "valide" : "depose";
    if (report.status !== expected || versionOf(report) !== seenVersion) return "modifie";

    const status: Status =
      action === "valider" ? "valide" : action === "renvoyer" ? "a_corriger" : "depose";
    await tx
      .update(reports)
      .set({
        status,
        reviewNote: action === "renvoyer" ? note : null,
        reviewedById: action === "rouvrir" ? null : reviewer.id,
        reviewedAt: action === "rouvrir" ? null : new Date(),
      })
      .where(eq(reports.id, id));
    return "ok";
  });
}

export async function deleteReport(id: string, user: CurrentUser): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [report] = await tx.select().from(reports).where(eq(reports.id, id)).for("update");
    if (!report || report.isDemo !== user.isDemo || !canDelete(report, user)) return false;
    await tx.delete(reports).where(eq(reports.id, id));
    return true;
  });
}

/* ---------- Lecture ---------- */

const reviewers = alias(users, "reviewers");

export async function getReport(id: string, user: CurrentUser): Promise<ReportDetail | null> {
  const [row] = await db
    .select({
      report: reports,
      authorName: users.displayName,
      reviewerName: reviewers.displayName,
      video: {
        id: attachments.id,
        fileName: attachments.fileName,
        size: attachments.size,
        mimeType: attachments.mimeType,
      },
    })
    .from(reports)
    .innerJoin(users, eq(users.id, reports.authorId))
    .leftJoin(reviewers, eq(reviewers.id, reports.reviewedById))
    .leftJoin(attachments, eq(attachments.reportId, reports.id))
    .where(and(eq(reports.id, id), eq(reports.isDemo, user.isDemo)));
  if (!row || !canRead(row.report, user)) return null;
  return {
    ...row.report,
    authorName: row.authorName,
    reviewerName: row.reviewerName,
    video: row.video,
  };
}

const listColumns = {
  id: reports.id,
  reference: reports.reference,
  kind: reports.kind,
  status: reports.status,
  authorId: reports.authorId,
  agentName: reports.agentName,
  rio: reports.rio,
  summary: reports.summary,
  occurredAt: reports.occurredAt,
};

export type ReportListItem = Pick<Report, keyof typeof listColumns>;

export type ListQuery = {
  kind: Kind | null;
  status: Status | null;
  q: string;
  page: number;
  pageSize: number;
  /** Un relecteur voit toute l'unité, sauf s'il demande ses propres rapports. */
  mine: boolean;
};

function scopeOf(user: CurrentUser, mine: boolean) {
  const seesUnit = user.isDirection || (user.isReviewer && !mine);
  return and(
    eq(reports.isDemo, user.isDemo),
    seesUnit ? undefined : eq(reports.authorId, user.id),
  );
}

function matches(q: string) {
  const words = normalizeForSearch(q).split(/\s+/).filter(Boolean).slice(0, 8);
  return and(
    ...words.map((word) => like(reports.searchText, `%${word.replace(/[\\%_]/g, "\\$&")}%`)),
  );
}

export async function listReports(user: CurrentUser, query: ListQuery) {
  const base = and(
    scopeOf(user, query.mine),
    query.kind ? eq(reports.kind, query.kind) : undefined,
    matches(query.q),
  );
  const [items, totals] = await Promise.all([
    db
      .select(listColumns)
      .from(reports)
      .where(and(base, query.status ? eq(reports.status, query.status) : undefined))
      .orderBy(desc(reports.createdAt))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db
      .select({ status: reports.status, total: count() })
      .from(reports)
      .where(base)
      .groupBy(reports.status),
  ]);
  const byStatus: Record<Status, number> = { depose: 0, a_corriger: 0, valide: 0 };
  for (const row of totals) byStatus[row.status] = row.total;
  const all = byStatus.depose + byStatus.a_corriger + byStatus.valide;
  return {
    items: items as ReportListItem[],
    byStatus,
    all,
    total: query.status ? byStatus[query.status] : all,
  };
}

export async function countToReview(user: CurrentUser): Promise<number> {
  if (!user.isReviewer) return 0;
  const [row] = await db
    .select({ total: count() })
    .from(reports)
    .where(and(scopeOf(user, false), eq(reports.status, "depose"), ne(reports.authorId, user.id)));
  return row?.total ?? 0;
}
