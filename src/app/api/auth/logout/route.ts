import { isSameOrigin, jsonError, publicOrigin, redirectTo } from "@/lib/http";
import { endSession } from "@/lib/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "Requête refusée.");
  await endSession(publicOrigin(request.headers).startsWith("https:"));
  return redirectTo("/");
}
