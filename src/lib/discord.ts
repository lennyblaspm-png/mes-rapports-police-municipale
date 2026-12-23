import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { discordConfig } from "./config";

const API = "https://discord.com/api/v10";
const AUTHORIZE = "https://discord.com/oauth2/authorize";
const SCOPES = "identify guilds guilds.members.read";
const ADMINISTRATOR = BigInt(8);

type PartialGuild = { id: string; owner?: boolean; permissions?: string };

export type DiscordProfile = {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
};

export type Membership =
  | { status: "ok"; hasRole: boolean; isReviewer: boolean; nick: string | null }
  /** Discord ne répond pas : on ne conclut rien. */
  | { status: "unavailable" }
  /** L'utilisateur a retiré l'autorisation, ou le jeton a expiré. */
  | { status: "revoked" };

export class DiscordLoginError extends Error {
  constructor(readonly reason: "identifiants" | "expire" | "discord") {
    super(reason);
  }
}

export function authorizeUrl(state: string, verifier: string, redirectUri: string): string {
  const url = new URL(AUTHORIZE);
  url.search = new URLSearchParams({
    client_id: discordConfig.clientId,
    response_type: "code",
    scope: SCOPES,
    redirect_uri: redirectUri,
    state,
    prompt: "none",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return url.href;
}

export async function exchangeCode(code: string, verifier: string, redirectUri: string) {
  const basic = Buffer.from(`${discordConfig.clientId}:${discordConfig.clientSecret}`);
  const response = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic.toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {
    throw new DiscordLoginError("discord");
  });

  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!response.ok || !body.access_token) {
    console.error("[discord] échange du code refusé", response.status, body.error);
    if (body.error === "invalid_client" || response.status === 401) {
      throw new DiscordLoginError("identifiants");
    }
    throw new DiscordLoginError(body.error === "invalid_grant" ? "expire" : "discord");
  }
  return { accessToken: body.access_token, expiresIn: body.expires_in ?? 604_800 };
}

/** GET avec respect des limites de débit. `null` si Discord ne répond pas à temps. */
async function get(path: string, token: string, deadline: number): Promise<Response | null> {
  for (;;) {
    const left = deadline - Date.now();
    if (left <= 0) return null;
    let response: Response;
    try {
      response = await fetch(`${API}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(Math.min(left, 8000)),
      });
    } catch {
      return null;
    }
    if (response.status !== 429) return response;
    const wait = Number(response.headers.get("retry-after") ?? 1) * 1000 + 100;
    if (Date.now() + wait >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

export async function fetchProfile(token: string): Promise<DiscordProfile> {
  const response = await get("/users/@me", token, Date.now() + 10_000);
  if (!response?.ok) throw new DiscordLoginError("discord");
  return (await response.json()) as DiscordProfile;
}

function isAdmin(guild: PartialGuild): boolean {
  if (guild.owner) return true;
  return (BigInt(guild.permissions ?? "0") & ADMINISTRATOR) !== BigInt(0);
}

/**
 * Un rôle n'existe que sur un seul serveur. Une fois ce serveur trouvé, il est
 * mémorisé : les connexions suivantes ne demandent plus que deux appels.
 */
export async function readMembership(token: string, maxWait: number): Promise<Membership> {
  const deadline = Date.now() + maxWait;
  const list = await get("/users/@me/guilds", token, deadline);
  if (list?.status === 401) return { status: "revoked" };
  if (!list?.ok) return { status: "unavailable" };
  const guilds = (await list.json()) as PartialGuild[];

  const memoKey = `guild_of_role:${discordConfig.requiredRoleId}`;
  const known = discordConfig.guildId || (await getSetting(memoKey));
  const candidates = known
    ? guilds.filter((guild) => guild.id === known)
    : [...guilds].sort((a, b) => Number(isAdmin(b)) - Number(isAdmin(a)));

  for (const guild of candidates) {
    const response = await get(`/users/@me/guilds/${guild.id}/member`, token, deadline);
    if (response?.status === 401) return { status: "revoked" };
    if (response?.status === 403 || response?.status === 404) continue;
    if (!response?.ok) return { status: "unavailable" };

    const member = (await response.json()) as { roles?: string[]; nick?: string | null };
    const roles = member.roles ?? [];
    const hasReviewerRole = roles.some((role) => discordConfig.reviewerRoleIds.includes(role));
    const hasAccessRole = roles.includes(discordConfig.requiredRoleId) || hasReviewerRole;
    if (!hasAccessRole) continue;
    if (!known) await setSetting(memoKey, guild.id);
    return {
      status: "ok",
      hasRole: true,
      isReviewer: isAdmin(guild) || hasReviewerRole,
      nick: member.nick ?? null,
    };
  }
  return { status: "ok", hasRole: false, isReviewer: false, nick: null };
}

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return row?.value ?? null;
}

async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}
