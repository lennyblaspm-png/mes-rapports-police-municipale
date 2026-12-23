import type { Kind } from "./reports/types";
import type { FormValues } from "./reports/validate";

/** Brouillon gardé dans le navigateur, un par agent et par type de rapport. */
const PREFIX = "registre:brouillon:1:";

export type VideoMeta = { id: string; fileName: string; size: number };
export type Draft = { values: FormValues; video: VideoMeta | null };

export const draftKeyOf = (userId: string, kind: Kind) => `${PREFIX}${userId}:${kind}`;

export function readDraft(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: Draft): void {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Stockage plein ou bloqué : le formulaire reste utilisable sans brouillon.
  }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Rien à effacer si le stockage est bloqué.
  }
}

/** À la déconnexion : rien ne doit rester sur un ordinateur partagé. */
export function clearAllDrafts(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("registre:")) localStorage.removeItem(key);
    }
  } catch {
    // Idem.
  }
}
