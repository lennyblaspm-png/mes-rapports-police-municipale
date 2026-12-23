import { parisInputToDate } from "../dates";
import { INTERVENTION_LIEUX, INTERVENTION_MOTIFS, QUALIFICATIONS, WEAPONS, type QuestionId } from "./kinds";
import type {
  Answers,
  Identity,
  InterventionAnswers,
  Kind,
  SeizedItem,
  SeizureAnswers,
  ShootingAnswers,
  Signature,
} from "./types";

export type YesNo = "" | "oui" | "non";

/** État brut du formulaire, identique pour les trois rapports. */
export type FormValues = {
  nom: string;
  rio: string;
  grade: string;
  confirme: boolean;
  date: string;
  armes: string[];
  balles: string;
  ldCsi: YesNo;
  ldCp: YesNo;
  videoId: string | null;
  videoLien: string;
  circonstances: string;
  intervention: string;
  motif: string;
  resume: string;
  lieu: string[];
  renfort: YesNo;
  qualification: string;
  explicatif: string;
  objets: { quantite: string; designation: string }[];
  signature: Signature | null;
};

export type FieldKey = Exclude<keyof FormValues, "videoId" | "videoLien"> | "video";
export type FieldErrors = Partial<Record<FieldKey, string>>;

export type ParsedReport = {
  identity: Identity;
  occurredAt: Date;
  answers: Answers;
  videoId: string | null;
};

export type ParseResult =
  | { ok: true; value: ParsedReport }
  | { ok: false; errors: FieldErrors };

export const MAX_TEXT = 10_000;
export const MAX_ITEMS = 100;
export const SIGNATURE_BOX = { width: 600, height: 220 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function questionOf(field: FieldKey): QuestionId {
  return field === "nom" || field === "rio" || field === "grade" || field === "confirme"
    ? "identite"
    : field;
}

export function emptyValues(date: string, identity?: Identity | null): FormValues {
  return {
    nom: identity?.nom ?? "",
    rio: identity?.rio ?? "",
    grade: identity?.grade ?? "",
    confirme: false,
    date,
    armes: [],
    balles: "",
    ldCsi: "",
    ldCp: "",
    videoId: null,
    videoLien: "",
    circonstances: "",
    intervention: "",
    motif: "",
    resume: "",
    lieu: [],
    renfort: "",
    qualification: "",
    explicatif: "",
    objets: [{ quantite: "1", designation: "" }],
    signature: null,
  };
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Postgres refuse les caractères nuls ; les retours Windows sont unifiés. */
function clean(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim()
    : "";
}

function integer(value: unknown): number | null {
  const text = typeof value === "number" ? String(value) : clean(value);
  return /^\d{1,6}$/.test(text) ? Number(text) : null;
}

function link(value: string): string | null {
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    // `URL.canParse` manque aux navigateurs un peu anciens, et ce code y tourne aussi.
    const url = new URL(candidate);
    const web = url.protocol === "https:" || url.protocol === "http:";
    return web && url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

function parseSignature(value: unknown): Signature | null {
  const input = record(value);
  if (input.mode === "texte") {
    const texte = clean(input.texte).replace(/\s+/g, " ").slice(0, 80);
    return texte.length >= 2 ? { mode: "texte", texte } : null;
  }
  if (input.mode !== "trace" || !Array.isArray(input.traits)) return null;

  const traits: number[][] = [];
  let ink = 0;
  for (const raw of input.traits.slice(0, 80)) {
    if (!Array.isArray(raw)) continue;
    const points = raw
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n))
      .slice(0, 1600)
      .map((n) => Math.round(Math.min(620, Math.max(-20, n)) * 10) / 10);
    if (points.length % 2 === 1) points.pop();
    if (points.length < 4) continue;
    for (let i = 2; i < points.length; i += 2) {
      ink += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
    }
    traits.push(points);
  }
  // Un point ou une rayure accidentelle ne vaut pas signature.
  return ink >= 60 ? { mode: "trace", traits } : null;
}

export function parseReport(kind: Kind, raw: unknown): ParseResult {
  const input = record(raw);
  const errors: FieldErrors = {};

  const longText = (field: FieldKey, missing: string): string => {
    const text = clean(input[field]);
    if (!text) errors[field] = missing;
    else if (text.length > MAX_TEXT) errors[field] = "10\u00a0000 caractères maximum.";
    return text;
  };
  const yesNo = (field: "ldCsi" | "ldCp" | "renfort"): boolean => {
    if (input[field] !== "oui" && input[field] !== "non") {
      errors[field] = "Répondez par oui ou par non.";
    }
    return input[field] === "oui";
  };

  const nom = clean(input.nom).replace(/\s+/g, " ");
  if (!nom) errors.nom = "Indiquez votre nom et votre prénom.";
  else if (nom.length > 80) errors.nom = "80 caractères maximum.";

  const rio = clean(input.rio).replace(/\s+/g, "");
  if (!rio) errors.rio = "Indiquez votre numéro RIO.";
  else if (!/^[\da-z-]{1,12}$/i.test(rio)) {
    errors.rio = "Chiffres et lettres seulement, 12 maximum.";
  }

  const grade = clean(input.grade).replace(/\s+/g, " ");
  if (!grade) errors.grade = "Choisissez votre grade.";
  else if (grade.length > 60) errors.grade = "60 caractères maximum.";

  if (input.confirme !== true) errors.confirme = "Cochez la case pour confirmer.";

  const occurredAt = parisInputToDate(clean(input.date));
  if (!occurredAt) errors.date = "Indiquez la date et l’heure.";
  else if (occurredAt.getTime() > Date.now() + 10 * 60_000) {
    errors.date = "Cette date est dans le futur.";
  } else if (occurredAt.getTime() < Date.UTC(2000, 0, 1)) {
    errors.date = "Vérifiez l’année.";
  }

  let answers: Answers;
  let videoId: string | null = null;

  if (kind === "tir") {
    const picked = Array.isArray(input.armes) ? input.armes : [];
    const armes = WEAPONS.filter((w) => picked.includes(w.value)).map((w) => w.value);
    if (armes.length === 0) errors.armes = "Cochez au moins une arme.";

    const balles = integer(input.balles);
    if (balles === null) errors.balles = "Indiquez un nombre, 0 si aucune balle.";
    else if (balles > 999) errors.balles = "999 au maximum.";

    const typed = clean(input.videoLien);
    const videoLien = typed ? link(typed) : null;
    if (typed && !videoLien) errors.video = "Ce lien n’est pas valide.";
    if (isUuid(input.videoId)) videoId = input.videoId;

    answers = {
      armes,
      balles: balles ?? 0,
      ldCsi: yesNo("ldCsi"),
      ldCp: yesNo("ldCp"),
      videoLien,
      circonstances: longText("circonstances", "Expliquez les circonstances."),
    };
  } else if (kind === "intervention") {
    const motif = INTERVENTION_MOTIFS.includes(clean(input.motif)) ? clean(input.motif) : "";
    if (!motif) errors.motif = "Choisissez un motif d’intervention.";
    const lieux = Array.isArray(input.lieu) ? input.lieu.filter((v): v is string => typeof v === "string" && INTERVENTION_LIEUX.includes(v)) : [];
    if (!lieux.length) errors.lieu = "Cochez au moins un lieu.";
    answers = {
      motif,
      resume: longText("resume", "Résumez brièvement l’intervention."),
      lieu: lieux,
      renfort: yesNo("renfort"),
    };
  } else {
    const qualification = QUALIFICATIONS.find((q) => q.value === input.qualification)?.value;
    if (!qualification) errors.qualification = "Choisissez OPJ, APJ ou APJA.";

    const objets: SeizedItem[] = [];
    for (const row of Array.isArray(input.objets) ? input.objets : []) {
      const item = record(row);
      const designation = clean(item.designation).replace(/\s+/g, " ");
      if (!designation) continue;
      const quantite = integer(item.quantite);
      if (!quantite) errors.objets = `Indiquez la quantité pour «\u00a0${designation.slice(0, 40)}\u00a0».`;
      else if (designation.length > 200) errors.objets = "200 caractères maximum par objet.";
      objets.push({ quantite: quantite ?? 1, designation });
    }
    if (objets.length === 0) errors.objets = "Ajoutez au moins un objet.";
    else if (objets.length > MAX_ITEMS) errors.objets = `${MAX_ITEMS} objets maximum.`;

    const signature = parseSignature(input.signature);
    if (!signature) errors.signature = "Signez le rapport.";

    answers = {
      qualification: qualification ?? "APJA",
      explicatif: longText("explicatif", "Rédigez le rapport explicatif."),
      objets,
      signature: signature ?? { mode: "texte", texte: "" },
    };
  }

  if (Object.keys(errors).length > 0 || !occurredAt) return { ok: false, errors };
  return { ok: true, value: { identity: { nom, rio, grade }, occurredAt, answers, videoId } };
}

/** Sert à cocher les cases de la souche pendant la saisie. */
export function isAnswered(id: QuestionId, values: FormValues, hasVideo: boolean): boolean {
  switch (id) {
    case "identite":
      return Boolean(values.nom.trim() && values.rio.trim() && values.grade.trim() && values.confirme);
    case "armes":
      return values.armes.length > 0;
    case "objets":
      return values.objets.some((item) => item.designation.trim() !== "");
    case "signature":
      return parseSignature(values.signature) !== null;
    case "video":
      return hasVideo || values.videoLien.trim() !== "";
    case "lieu":
      return values.lieu.length > 0;
    default:
      return typeof values[id] === "string" && values[id].trim() !== "";
  }
}

const weaponLabel = (value: string) => WEAPONS.find((w) => w.value === value)?.label ?? value;

function excerpt(text: string, max = 150): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

export function summarize(kind: Kind, answers: Answers): string {
  if (kind === "tir") {
    const a = answers as ShootingAnswers;
    const shots =
      a.balles === 0 ? "aucune balle tirée" : a.balles === 1 ? "1 balle tirée" : `${a.balles} balles tirées`;
    return `${a.armes.map(weaponLabel).join(" + ")}, ${shots}`;
  }
  if (kind === "intervention") return excerpt((answers as InterventionAnswers).resume);
  const items = (answers as SeizureAnswers).objets;
  return excerpt(items.map((item) => `${item.quantite} × ${item.designation}`).join(", "));
}

export function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/’/g, "'")
    .toLowerCase();
}

export function buildSearchText(
  reference: string,
  kind: Kind,
  identity: Identity,
  answers: Answers,
): string {
  const parts = [reference, identity.nom, identity.rio, identity.grade, summarize(kind, answers)];
  if (kind === "tir") parts.push((answers as ShootingAnswers).circonstances);
  if (kind === "intervention") { const a = answers as InterventionAnswers; parts.push(a.motif, a.resume, ...a.lieu); }
  if (kind === "saisie") {
    const a = answers as SeizureAnswers;
    parts.push(a.qualification, a.explicatif, ...a.objets.map((item) => item.designation));
  }
  return normalizeForSearch(parts.join(" "));
}

/** Recharge un rapport existant dans le formulaire de correction. */
export function valuesFromReport(
  kind: Kind,
  identity: Identity,
  date: string,
  answers: Answers,
): FormValues {
  const values = emptyValues(date, identity);
  const yes = (value: boolean): YesNo => (value ? "oui" : "non");
  if (kind === "tir") {
    const a = answers as ShootingAnswers;
    return {
      ...values,
      armes: a.armes,
      balles: String(a.balles),
      ldCsi: yes(a.ldCsi),
      ldCp: yes(a.ldCp),
      videoLien: a.videoLien ?? "",
      circonstances: a.circonstances,
    };
  }
  if (kind === "intervention") {
    const a = answers as InterventionAnswers;
    return { ...values, motif: a.motif, resume: a.resume, lieu: a.lieu ?? [], renfort: yes(a.renfort) };
  }
  const a = answers as SeizureAnswers;
  return {
    ...values,
    qualification: a.qualification,
    explicatif: a.explicatif,
    objets: a.objets.map((item) => ({ quantite: String(item.quantite), designation: item.designation })),
    signature: a.signature,
  };
}
