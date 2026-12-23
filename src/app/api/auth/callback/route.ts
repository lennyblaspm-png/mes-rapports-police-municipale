import { cookies } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { discordReady } from "@/lib/config";
import { DiscordLoginError, exchangeCode, fetchProfile, readMembership } from "@/lib/discord";
import { redirectTo } from "@/lib/http";
import { OAUTH_COOKIE, decodePending } from "@/lib/oauth-cookie";
import { startSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const WEEK = 7 * 24 * 3600;

export async function GET(request: Request) {
  if (!discordReady) return redirectTo("/", 302);

  const params = new URL(request.url).searchParams;
  const store = await cookies();
  const pending = decodePending(store.get(OAUTH_COOKIE)?.value);
  store.set(OAUTH_COOKIE, "", { path: "/api/auth", maxAge: 0 });

  if (params.has("error")) return redirectTo("/?erreur=annule", 302);
  const code = params.get("code");
  if (!pending || !code || params.get("state") !== pending.state) {
    return redirectTo("/?erreur=expire", 302);
  }

  try {
    const { accessToken, expiresIn } = await exchangeCode(
      code,
      pending.verifier,
      pending.redirectUri,
    );
    const profile = await fetchProfile(accessToken);
    const membership = await readMembership(accessToken, 25_000);
    if (membership.status !== "ok") throw new DiscordLoginError("discord");

    const now = new Date();
    const account = {
      username: profile.username,
      displayName: membership.nick ?? profile.global_name ?? profile.username,
      avatarHash: profile.avatar,
      hasRole: membership.hasRole,
      isReviewer: membership.isReviewer,
      roleCheckedAt: now,
      lastLoginAt: now,
    };
    await db
      .insert(users)
      .values({ id: profile.id, ...account })
      .onConflictDoUpdate({ target: users.id, set: account });

    // La session ne dure pas plus longtemps que le jeton qui sert à revérifier le rôle.
    await startSession({
      userId: profile.id,
      isDemo: false,
      https: pending.redirectUri.startsWith("https:"),
      lifetimeSeconds: Math.max(60, Math.min(expiresIn, WEEK) - 60),
      accessToken,
    });
    return redirectTo(membership.hasRole ? (pending.next ?? "/deposer") : "/acces-refuse", 302);
  } catch (error) {
    if (error instanceof DiscordLoginError) return redirectTo(`/?erreur=${error.reason}`, 302);
    console.error("[auth] connexion impossible", error);
    return redirectTo("/?erreur=discord", 302);
  }
}
