import type { FieldErrors } from "./reports/validate";

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(:\d+)?$/;

/**
 * Adresse publique du site. `request.url` n'est pas fiable derrière un proxy
 * (il contient l'hôte interne) ; on part donc de ce que voit le navigateur.
 */
export function publicOrigin(headers: Headers): string {
  const forced = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (forced) return forced;

  if (headers.get("sec-fetch-site") === "same-origin") {
    const referer = headers.get("referer");
    if (referer && URL.canParse(referer)) return new URL(referer).origin;
  }

  const first = (name: string) => headers.get(name)?.split(",")[0].trim() || null;
  const host = first("x-forwarded-host") ?? first("host") ?? "localhost:3000";
  const proto = LOCAL_HOST.test(host) ? "http" : (first("x-forwarded-proto") ?? "https");
  return `${proto}://${host}`;
}

/** Refuse les écritures déclenchées depuis un autre site. */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  if (!origin) return true;
  return URL.canParse(origin) && new URL(origin).origin === publicOrigin(request.headers);
}

/** N'accepte qu'un chemin interne, pour éviter les redirections ouvertes. */
export function safePath(value: unknown): string | null {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value)) return null;
  if (!URL.canParse(value, "http://interne.test")) return null;
  const url = new URL(value, "http://interne.test");
  return url.origin === "http://interne.test" ? url.pathname + url.search : null;
}

/** Redirection relative : le navigateur garde l'adresse qu'il utilise déjà. */
export function redirectTo(path: string, status: 302 | 303 = 303): Response {
  return new Response(null, { status, headers: { Location: path } });
}

export function jsonError(status: number, error: string, fields?: FieldErrors): Response {
  return Response.json({ error, ...(fields ? { fields } : {}) }, { status });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
