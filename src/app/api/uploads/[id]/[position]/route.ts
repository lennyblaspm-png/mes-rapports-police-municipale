import { apiMember } from "@/lib/guard";
import { jsonError } from "@/lib/http";
import { isUuid } from "@/lib/reports/validate";
import {
  detectVideo,
  discardUpload,
  expectedChunkSize,
  getUpload,
  setMimeType,
  storeChunk,
} from "@/lib/uploads";

type Context = { params: Promise<{ id: string; position: string }> };

export async function PUT(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;

  const { id, position: raw } = await params;
  const file = isUuid(id) ? await getUpload(id) : null;
  if (!file || file.ownerId !== user.id || file.complete) {
    return jsonError(404, "Envoi introuvable. Recommencez.");
  }
  const position = /^\d{1,5}$/.test(raw) ? Number(raw) : -1;
  const expected = position < 0 ? 0 : expectedChunkSize(file, position);
  if (expected <= 0) return jsonError(400, "Morceau hors du fichier.");
  if (Number(request.headers.get("content-length") ?? 0) > expected) {
    return jsonError(413, "Morceau trop grand.");
  }

  const data = Buffer.from(await request.arrayBuffer());
  if (data.length !== expected) return jsonError(400, "Morceau incomplet.");

  if (position === 0) {
    const mimeType = detectVideo(data.subarray(0, 64));
    if (!mimeType) {
      await discardUpload(id, user.id);
      return jsonError(415, "Ce fichier n’est pas une vidéo MP4, MOV, WebM, MKV ou AVI.");
    }
    await setMimeType(id, mimeType);
  }
  await storeChunk(file, position, data);
  return new Response(null, { status: 204 });
}
