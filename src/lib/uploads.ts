import { and, count, eq, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { attachmentChunks, attachments, reports } from "@/db/schema";
import type { CurrentUser } from "./session";

/**
 * Les vidéos sont envoyées par morceaux de 4 Mo et rangées dans PostgreSQL :
 * pas de service de stockage à brancher, une coupure réseau ne fait renvoyer
 * qu'un morceau, et la lecture ne charge que la partie demandée.
 */
export const CHUNK_SIZE = 4 * 1024 * 1024;
const KEEP_UNUSED = 48 * 60 * 60_000;

export type Attachment = typeof attachments.$inferSelect;

const PHOTO_OR_AUDIO = ["heic", "heix", "hevc", "mif1", "msf1", "avif", "avis", "M4A ", "M4B "];

/** Reconnaît le conteneur vidéo à ses premiers octets, sans se fier au nom. */
export function detectVideo(head: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  const box = ascii(4, 8);
  if (box === "ftyp") {
    const brand = ascii(8, 12);
    if (PHOTO_OR_AUDIO.includes(brand)) return null;
    return brand === "qt  " ? "video/quicktime" : "video/mp4";
  }
  if (["moov", "mdat", "wide", "free", "skip"].includes(box)) return "video/quicktime";
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return ascii(0, 64).includes("webm") ? "video/webm" : "video/x-matroska";
  }
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "AVI ") return "video/x-msvideo";
  return null;
}

export async function openUpload(ownerId: string, fileName: string, size: number) {
  // Ménage : envois jamais rattachés à un rapport.
  await db
    .delete(attachments)
    .where(
      and(
        isNull(attachments.reportId),
        lt(attachments.createdAt, new Date(Date.now() - KEEP_UNUSED)),
      ),
    );
  const [row] = await db
    .insert(attachments)
    .values({
      ownerId,
      fileName,
      size,
      chunkSize: CHUNK_SIZE,
      mimeType: "application/octet-stream",
    })
    .returning({ id: attachments.id });
  return row.id;
}

export async function getUpload(id: string): Promise<Attachment | null> {
  const [row] = await db.select().from(attachments).where(eq(attachments.id, id));
  return row ?? null;
}

export function expectedChunkSize(file: Attachment, position: number): number {
  return Math.min(file.chunkSize, file.size - position * file.chunkSize);
}

export async function storeChunk(file: Attachment, position: number, data: Buffer) {
  await db
    .insert(attachmentChunks)
    .values({ attachmentId: file.id, position, data })
    .onConflictDoUpdate({
      target: [attachmentChunks.attachmentId, attachmentChunks.position],
      set: { data },
    });
}

export async function setMimeType(id: string, mimeType: string) {
  await db.update(attachments).set({ mimeType }).where(eq(attachments.id, id));
}

export async function completeUpload(file: Attachment): Promise<boolean> {
  const [stored] = await db
    .select({
      chunks: count(),
      bytes: sql<string>`coalesce(sum(octet_length(${attachmentChunks.data})), 0)`,
    })
    .from(attachmentChunks)
    .where(eq(attachmentChunks.attachmentId, file.id));
  const whole =
    stored.chunks === Math.ceil(file.size / file.chunkSize) && Number(stored.bytes) === file.size;
  if (whole) await db.update(attachments).set({ complete: true }).where(eq(attachments.id, file.id));
  return whole;
}

/** Une vidéo déjà rattachée ne s'efface qu'en modifiant le rapport. */
export async function discardUpload(id: string, ownerId: string) {
  await db
    .delete(attachments)
    .where(
      and(eq(attachments.id, id), eq(attachments.ownerId, ownerId), isNull(attachments.reportId)),
    );
}

export async function canWatch(file: Attachment, user: CurrentUser): Promise<boolean> {
  if (file.ownerId === user.id) return true;
  if ((!user.isReviewer && !user.isDirection) || !file.reportId) return false;
  const [report] = await db
    .select({ isDemo: reports.isDemo })
    .from(reports)
    .where(eq(reports.id, file.reportId));
  return report?.isDemo === user.isDemo;
}

/** Lit les octets `start` à `end` inclus, un morceau à la fois. */
export function readBytes(file: Attachment, start: number, end: number): ReadableStream<Uint8Array> {
  let offset = start;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (offset > end) {
        controller.close();
        return;
      }
      const position = Math.floor(offset / file.chunkSize);
      const chunkStart = position * file.chunkSize;
      const [row] = await db
        .select({ data: attachmentChunks.data })
        .from(attachmentChunks)
        .where(
          and(eq(attachmentChunks.attachmentId, file.id), eq(attachmentChunks.position, position)),
        );
      if (!row) {
        controller.error(new Error("Morceau de vidéo manquant"));
        return;
      }
      const to = Math.min(row.data.length, end - chunkStart + 1);
      controller.enqueue(new Uint8Array(row.data.subarray(offset - chunkStart, to)));
      offset = chunkStart + to;
    },
  });
}

/** `null` = fichier entier, `"invalid"` = plage hors du fichier. */
export function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | "invalid" | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "");
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start > end || start >= size ? "invalid" : { start, end };
}
