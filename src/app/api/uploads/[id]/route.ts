import { apiMember } from "@/lib/guard";
import { jsonError } from "@/lib/http";
import { isUuid } from "@/lib/reports/validate";
import {
  canWatch,
  completeUpload,
  discardUpload,
  getUpload,
  parseRange,
  readBytes,
} from "@/lib/uploads";

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = "Vidéo introuvable.";

/** Lecture en continu, avec reprise à n'importe quel endroit de la vidéo. */
export async function GET(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;
  const { id } = await params;
  const file = isUuid(id) ? await getUpload(id) : null;
  if (!file?.complete || !(await canWatch(file, user))) return jsonError(404, NOT_FOUND);

  const query = new URL(request.url).searchParams;
  if (query.has("info")) {
    return Response.json({ id: file.id, fileName: file.fileName, size: file.size });
  }

  const range = parseRange(request.headers.get("range"), file.size);
  if (range === "invalid") {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${file.size}` },
    });
  }
  const { start, end } = range ?? { start: 0, end: file.size - 1 };
  const disposition = query.has("telecharger") ? "attachment" : "inline";
  const headers = new Headers({
    "Content-Type": file.mimeType,
    "Content-Length": String(end - start + 1),
    "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${file.size}`);
  return new Response(readBytes(file, start, end), { status: range ? 206 : 200, headers });
}

/** Tous les morceaux sont arrivés : on vérifie qu'il n'en manque aucun. */
export async function POST(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;
  const { id } = await params;
  const file = isUuid(id) ? await getUpload(id) : null;
  if (!file || file.ownerId !== user.id) return jsonError(404, NOT_FOUND);
  if (!file.complete && !(await completeUpload(file))) {
    return jsonError(409, "La vidéo est incomplète. Renvoyez-la.");
  }
  return Response.json({ id: file.id, fileName: file.fileName, size: file.size });
}

export async function DELETE(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;
  const { id } = await params;
  if (isUuid(id)) await discardUpload(id, user.id);
  return new Response(null, { status: 204 });
}
