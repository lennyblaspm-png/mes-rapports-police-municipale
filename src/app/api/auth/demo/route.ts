import { discordReady } from "@/lib/config";
import { isSameOrigin, jsonError, publicOrigin, redirectTo, safePath } from "@/lib/http";
import { ensureDemo } from "@/lib/reports/demo";
import { startSession } from "@/lib/session";

/** Disponible uniquement tant que la connexion Discord n'est pas configurée. */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || discordReady) {
    return jsonError(404, "La démonstration est désactivée.");
  }
  if (!isSameOrigin(request)) return jsonError(403, "Requête refusée.");

  const form = await request.formData();
  await ensureDemo();
  await startSession({
    userId: form.get("role") === "chef" ? "demo-chef" : "demo-agent",
    isDemo: true,
    https: publicOrigin(request.headers).startsWith("https:"),
    lifetimeSeconds: 24 * 3600,
  });
  return redirectTo(safePath(form.get("suite")) ?? "/deposer");
}
