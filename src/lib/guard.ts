import { redirect } from "next/navigation";
import { isSameOrigin, jsonError } from "./http";
import { getCurrentUser, type CurrentUser } from "./session";

/** Pages : renvoie à la connexion en gardant la page demandée. */
export async function requireMember(path: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/?suite=${encodeURIComponent(path)}`);
  if (!user.hasRole) redirect("/acces-refuse");
  return user;
}

/** Réserve une page aux comptes Discord avec rôle (interdit au compte direction). */
export async function requireDiscordMember(path: string): Promise<CurrentUser> {
  const user = await requireMember(path);
  if (user.isDirection) redirect("/rapports");
  return user;
}

export async function requireReviewer(path: string): Promise<CurrentUser> {
  const user = await requireMember(path);
  if (user.isDirection) redirect("/rapports");
  if (!user.isReviewer) redirect("/deposer");
  return user;
}

/** Routes d'API : renvoie soit l'utilisateur, soit la réponse d'erreur. */
export async function apiMember(request: Request): Promise<CurrentUser | Response> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return jsonError(403, "Requête refusée.");
  }
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Votre session a expiré. Reconnectez-vous.");
  if (!user.hasRole) return jsonError(403, "Votre compte n'a plus le rôle demandé.");
  if (user.isDirection && request.method !== "GET") {
    return jsonError(403, "Ce compte est en lecture seule.");
  }
  return user;
}
