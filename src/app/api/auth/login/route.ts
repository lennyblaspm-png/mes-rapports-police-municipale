import { cookies } from "next/headers";
import { discordReady } from "@/lib/config";
import { randomToken } from "@/lib/crypto";
import { authorizeUrl } from "@/lib/discord";
import { publicOrigin, redirectTo, safePath } from "@/lib/http";
import { OAUTH_COOKIE, encodePending } from "@/lib/oauth-cookie";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!discordReady) return redirectTo("/", 302);

  const pending = {
    state: randomToken(),
    verifier: randomToken(),
    redirectUri: `${publicOrigin(request.headers)}/api/auth/callback`,
    next: safePath(new URL(request.url).searchParams.get("suite")),
  };
  (await cookies()).set(OAUTH_COOKIE, encodePending(pending), {
    httpOnly: true,
    sameSite: "lax",
    secure: pending.redirectUri.startsWith("https:"),
    path: "/api/auth",
    maxAge: 600,
  });
  return redirectTo(authorizeUrl(pending.state, pending.verifier, pending.redirectUri), 302);
}
