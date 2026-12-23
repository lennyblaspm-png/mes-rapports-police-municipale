import { maxVideoBytes } from "@/lib/config";
import { apiMember } from "@/lib/guard";
import { jsonError, readJson } from "@/lib/http";
import { CHUNK_SIZE, openUpload } from "@/lib/uploads";

/** Ouvre un envoi de vidéo ; les morceaux suivent un par un. */
export async function POST(request: Request) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;

  const { name, size } = await readJson(request);
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) {
    return jsonError(400, "Ce fichier est vide.");
  }
  if (size > maxVideoBytes) {
    const limit = Math.round(maxVideoBytes / 1024 / 1024);
    return jsonError(413, `Vidéo trop lourde (${limit}\u00a0Mo maximum). Collez plutôt un lien.`);
  }
  const fileName =
    (typeof name === "string" ? name : "")
      .replace(/[\u0000-\u001f\u007f/\\]/g, "")
      .trim()
      .slice(-120) || "video";
  const id = await openUpload(user.id, fileName, size);
  return Response.json({ id, chunkSize: CHUNK_SIZE }, { status: 201 });
}
