import { isSameOrigin, jsonError, redirectTo } from "@/lib/http";
import { recheckCurrentUser } from "@/lib/session";

/** « Vérifier à nouveau » : relit le rôle sans repasser par la connexion. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "Requête refusée.");
  const user = await recheckCurrentUser();
  if (!user) return redirectTo("/?erreur=expire");
  return redirectTo(user.hasRole ? "/deposer" : "/acces-refuse?verifie=1");
}
