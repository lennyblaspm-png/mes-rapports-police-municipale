/**
 * Toutes les heures sont saisies et affichées en heure de Paris,
 * quel que soit le fuseau du serveur ou de l'appareil.
 */
const ZONE = "Europe/Paris";

const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function parisParts(date: Date): Record<string, string> {
  return Object.fromEntries(
    clock.formatToParts(date).map((part) => [part.type, part.value]),
  );
}

function offsetAt(time: number): number {
  const p = parisParts(new Date(time));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(time / 1000) * 1000;
}

/** « 2026-03-14T22:40 » saisi à Paris vers l'instant exact. */
export function parisInputToDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(naive)) return null;
  // Deux passes : la seconde corrige les abords des changements d'heure.
  const firstPass = naive - offsetAt(naive);
  return new Date(naive - offsetAt(firstPass));
}

/** Valeur pour un champ datetime-local. */
export function dateToParisInput(date: Date): string {
  const p = parisParts(date);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function parisYear(date: Date): string {
  return parisParts(date).year;
}

const longDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: ZONE,
  day: "numeric",
  month: "long",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const time = new Intl.DateTimeFormat("fr-FR", {
  timeZone: ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

/** « 14 mars 2026 à 22:40 » */
export function formatLong(date: Date): string {
  return `${longDate.format(date)} à ${time.format(date)}`;
}

/** « 14/03/2026 22:40 » */
export function formatShort(date: Date): string {
  return `${shortDate.format(date)} ${time.format(date)}`;
}
