import { cookies } from "next/headers";
import { cache } from "react";
import { and, eq, gt, isNull, lt, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { discordReady } from "./config";
import { randomToken, seal, sha256, unseal } from "./crypto";
import { readMembership } from "./discord";
import type { Identity } from "./reports/types";

const COOKIE = "registre_session";
const RECHECK_AFTER = 10 * 60_000;
const RETRY_AFTER = 60_000;

type UserRow = typeof users.$inferSelect;

export type CurrentUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  hasRole: boolean;
  /** Relit les rapports de toute l'unité. */
  isReviewer: boolean;
  isDemo: boolean;
  identity: Identity | null;
};

function toCurrentUser(user: UserRow): CurrentUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarHash
      ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatarHash}.png?size=80`
      : null,
    hasRole: user.hasRole,
    isReviewer: user.hasRole && user.isReviewer,
    isDemo: user.isDemo,
    identity:
      user.agentName && user.rio && user.grade
        ? { nom: user.agentName, rio: user.rio, grade: user.grade }
        : null,
  };
}

async function readSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ user: users, tokenHash: sessions.tokenHash, accessToken: sessions.accessToken })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())));
  if (!row) return null;
  // La démonstration s'arrête dès que Discord est configuré, et inversement
  // un compte Discord n'est plus reconnu si son rôle ne peut plus être vérifié.
  const usable = row.user.isDemo ? !discordReady : discordReady;
  return usable ? row : null;
}

/**
 * Rejoue la vérification du rôle auprès de Discord toutes les dix minutes.
 * Une seule requête s'en charge ; si Discord est injoignable, la dernière
 * réponse connue reste valable et on réessaie une minute plus tard.
 */
async function withFreshRole(
  session: NonNullable<Awaited<ReturnType<typeof readSession>>>,
  force: boolean,
): Promise<UserRow | null> {
  const { user } = session;
  if (user.isDemo) return user;

  const due = new Date(Date.now() - RECHECK_AFTER);
  if (!force && user.roleCheckedAt && user.roleCheckedAt > due) return user;

  const [claimed] = await db
    .update(users)
    .set({ roleCheckedAt: new Date() })
    .where(
      and(
        eq(users.id, user.id),
        force ? undefined : or(isNull(users.roleCheckedAt), lte(users.roleCheckedAt, due)),
      ),
    )
    .returning({ id: users.id });
  if (!claimed) return user;

  const token = session.accessToken ? unseal(session.accessToken) : null;
  const membership = token
    ? await readMembership(token, force ? 20_000 : 6_000)
    : ({ status: "revoked" } as const);

  if (membership.status === "revoked") {
    await db.delete(sessions).where(eq(sessions.tokenHash, session.tokenHash));
    return null;
  }
  if (membership.status === "unavailable") {
    await db
      .update(users)
      .set({ roleCheckedAt: new Date(Date.now() - RECHECK_AFTER + RETRY_AFTER) })
      .where(eq(users.id, user.id));
    return user;
  }
  const [fresh] = await db
    .update(users)
    .set({ hasRole: membership.hasRole, isReviewer: membership.isReviewer })
    .where(eq(users.id, user.id))
    .returning();
  return fresh ?? null;
}

/** Utilisateur connecté, lu une seule fois par requête. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  const user = session && (await withFreshRole(session, false));
  return user ? toCurrentUser(user) : null;
});

export async function recheckCurrentUser(): Promise<CurrentUser | null> {
  const session = await readSession();
  const user = session && (await withFreshRole(session, true));
  return user ? toCurrentUser(user) : null;
}

function cookieOptions(isDemo: boolean, https: boolean) {
  // L'aperçu de démonstration s'affiche parfois dans un cadre d'un autre site :
  // il lui faut un cookie partitionné. La vraie connexion reste en SameSite=Lax.
  return isDemo && https
    ? ({ httpOnly: true, path: "/", secure: true, sameSite: "none", partitioned: true } as const)
    : ({ httpOnly: true, path: "/", secure: https, sameSite: "lax" } as const);
}

export async function startSession(options: {
  userId: string;
  isDemo: boolean;
  https: boolean;
  lifetimeSeconds: number;
  accessToken?: string;
}): Promise<void> {
  const token = randomToken();
  const now = new Date();
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.insert(sessions).values({
    tokenHash: sha256(token),
    userId: options.userId,
    accessToken: options.accessToken ? seal(options.accessToken) : null,
    expiresAt: new Date(now.getTime() + options.lifetimeSeconds * 1000),
  });
  (await cookies()).set(COOKIE, token, {
    ...cookieOptions(options.isDemo, options.https),
    maxAge: options.lifetimeSeconds,
  });
}

export async function endSession(https: boolean): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  store.set(COOKIE, "", { ...cookieOptions(!discordReady, https), maxAge: 0 });
}
