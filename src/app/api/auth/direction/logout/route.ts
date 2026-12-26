import { isSameOrigin, jsonError, publicOrigin, redirectTo } from "@/lib/http";
import { endDirectionSession } from "@/lib/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "Requête refusée.");
  const https = publicOrigin(request.headers).startsWith("https:");
  await endDirectionSession(https);
  return redirectTo("/");
}
