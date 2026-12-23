import { safePath } from "./http";

export const OAUTH_COOKIE = "registre_oauth";

/** Ce qu'il faut retrouver au retour de Discord. */
export type PendingLogin = {
  state: string;
  verifier: string;
  redirectUri: string;
  next: string | null;
};

export function encodePending(pending: PendingLogin): string {
  return Buffer.from(JSON.stringify(pending)).toString("base64url");
}

export function decodePending(value: string | undefined): PendingLogin | null {
  if (!value) return null;
  try {
    const raw = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as PendingLogin;
    if (!raw.state || !raw.verifier || !raw.redirectUri) return null;
    return { ...raw, next: safePath(raw.next) };
  } catch {
    return null;
  }
}
