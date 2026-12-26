import { timingSafeEqual } from "node:crypto";
import { isSameOrigin, jsonError, publicOrigin, redirectTo, safePath } from "@/lib/http";
import { startDirectionSession } from "@/lib/session";

const DIRECTION_EMAIL = "direction.pm@paris93.off";
const DIRECTION_PASSWORD = "Municipale93rp+";

function same(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "Requête refusée.");

  const form = await request.formData();
  const email = (form.get("email") ?? "").toString().trim().toLowerCase();
  const password = (form.get("password") ?? "").toString();
  const next = safePath(form.get("suite"));

  if (!same(email, DIRECTION_EMAIL) || !same(password, DIRECTION_PASSWORD)) {
    const params = new URLSearchParams({ erreur: "identifiants_direction" });
    if (next) params.set("suite", next);
    return redirectTo(`/?${params}`);
  }

  const https = publicOrigin(request.headers).startsWith("https:");
  await startDirectionSession({ https, lifetimeSeconds: 8 * 3600 });
  return redirectTo(next ?? "/rapports");
}
