import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Answers } from "../lib/reports/types";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

const at = (name: string) => timestamp(name, { withTimezone: true });

export const reportKind = pgEnum("report_kind", ["tir", "intervention", "saisie"]);
export const reportStatus = pgEnum("report_status", ["depose", "a_corriger", "valide"]);

/** Comptes Discord. Le dernier état connu du rôle est conservé ici. */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  avatarHash: text("avatar_hash"),
  hasRole: boolean("has_role").notNull().default(false),
  isReviewer: boolean("is_reviewer").notNull().default(false),
  roleCheckedAt: at("role_checked_at"),
  isDemo: boolean("is_demo").notNull().default(false),
  /** Identité du dernier dépôt, reproposée au rapport suivant. */
  agentName: text("agent_name"),
  rio: text("rio"),
  grade: text("grade"),
  createdAt: at("created_at").notNull().defaultNow(),
  lastLoginAt: at("last_login_at").notNull().defaultNow(),
});

/** Seule l'empreinte du jeton de session est stockée. */
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Jeton d'accès Discord chiffré, pour revérifier le rôle. */
    accessToken: text("access_token"),
    createdAt: at("created_at").notNull().defaultNow(),
    expiresAt: at("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** Compteur par type et par année : un numéro supprimé n'est jamais réattribué. */
export const reportCounters = pgTable("report_counters", {
  scope: text("scope").primaryKey(),
  lastNumber: integer("last_number").notNull(),
});

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull(),
    kind: reportKind("kind").notNull(),
    status: reportStatus("status").notNull().default("depose"),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    agentName: text("agent_name").notNull(),
    rio: text("rio").notNull(),
    grade: text("grade").notNull(),
    occurredAt: at("occurred_at").notNull(),
    answers: jsonb("answers").$type<Answers>().notNull(),
    summary: text("summary").notNull(),
    /** Texte sans accents ni majuscules, pour la recherche. */
    searchText: text("search_text").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: at("created_at").notNull().defaultNow(),
    editedAt: at("edited_at"),
    reviewedAt: at("reviewed_at"),
    reviewedById: text("reviewed_by_id").references(() => users.id),
    reviewNote: text("review_note"),
  },
  (t) => [
    uniqueIndex("reports_reference_idx").on(t.isDemo, t.reference),
    index("reports_author_idx").on(t.authorId, t.createdAt),
    index("reports_list_idx").on(t.isDemo, t.status, t.createdAt),
  ],
);

/** Vidéos. `report_id` reste vide tant que le rapport n'est pas déposé. */
export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reportId: uuid("report_id").references(() => reports.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    chunkSize: integer("chunk_size").notNull(),
    complete: boolean("complete").notNull().default(false),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("attachments_report_idx").on(t.reportId),
    index("attachments_owner_idx").on(t.ownerId),
  ],
);

export const attachmentChunks = pgTable(
  "attachment_chunks",
  {
    attachmentId: uuid("attachment_id")
      .notNull()
      .references(() => attachments.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    data: bytea("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.attachmentId, t.position] })],
);
