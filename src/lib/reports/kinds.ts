import type { Kind, Qualification, Status, Weapon } from "./types";

export type QuestionId =
  | "identite"
  | "armes"
  | "balles"
  | "ldCsi"
  | "ldCp"
  | "video"
  | "circonstances"
  | "intervention"
  | "motif"
  | "resume"
  | "lieu"
  | "renfort"
  | "qualification"
  | "explicatif"
  | "objets"
  | "date"
  | "signature";

export type Question = {
  id: QuestionId;
  label: string;
  /** Libellé court pour la souche et les aperçus. */
  short: string;
  optional?: true;
};

export type KindDef = {
  slug: Kind;
  code: string;
  title: string;
  short: string;
  questions: Question[];
};

const identity: Question = {
  id: "identite",
  label: "Confirmation d’identité, RIO et grade",
  short: "Identité, RIO, grade",
};

const dateTime: Question = {
  id: "date",
  label: "Date et heure",
  short: "Date et heure",
};

/**
 * Source unique des trois questionnaires : l'ordre et les libellés servent
 * au formulaire, à la lecture du rapport et à l'impression.
 */
export const KINDS: Record<Kind, KindDef> = {
  tir: {
    slug: "tir",
    code: "RT",
    title: "Rapport de tir",
    short: "Tir",
    questions: [
      identity,
      { id: "armes", label: "Arme utilisée", short: "Arme utilisée" },
      { id: "balles", label: "Nombre de balles tirées", short: "Balles tirées" },
      {
        id: "ldCsi",
        label: "Avez-vous agi en légitime défense\u00a0? Art.\u00a0L435-1",
        short: "Art.\u00a0L435-1",
      },
      {
        id: "ldCp",
        label:
          "Avez-vous agi en légitime défense\u00a0? Art.\u00a0122-5 et 122-7 du CP",
        short: "Art.\u00a0122-5 et 122-7",
      },
      {
        id: "video",
        label: "Avez-vous une vidéo ou un lien vidéo\u00a0? (GoPro)",
        short: "Vidéo GoPro",
        optional: true,
      },
      {
        id: "circonstances",
        label:
          "Expliquez-vous sur les circonstances de l’usage de votre arme de service",
        short: "Circonstances",
      },
      dateTime,
    ],
  },
  intervention: {
    slug: "intervention",
    code: "RI",
    title: "Rapport d’intervention",
    short: "Intervention",
    questions: [
      identity,
      { id: "motif", label: "Motif de l’intervention", short: "Motif" },
      { id: "resume", label: "Résumé bref de l’intervention", short: "Résumé" },
      { id: "lieu", label: "Lieu de l’intervention", short: "Lieu" },
      { id: "renfort", label: "Renfort TN93", short: "Renfort TN93" },
      dateTime,
    ],
  },
  saisie: {
    slug: "saisie",
    code: "RS",
    title: "Rapport de saisie",
    short: "Saisie",
    questions: [
      identity,
      {
        id: "qualification",
        label: "Qualification judiciaire",
        short: "Qualification judiciaire",
      },
      {
        id: "explicatif",
        label: "Rapport explicatif",
        short: "Rapport explicatif",
      },
      { id: "objets", label: "Objet(s) saisi(s)", short: "Objet(s) saisi(s)" },
      dateTime,
      { id: "signature", label: "Signature", short: "Signature" },
    ],
  },
};

export const KIND_LIST: KindDef[] = [KINDS.tir, KINDS.intervention, KINDS.saisie];

export function asKind(value: unknown): Kind | null {
  return value === "tir" || value === "intervention" || value === "saisie"
    ? value
    : null;
}

export function asStatus(value: unknown): Status | null {
  return value === "depose" || value === "a_corriger" || value === "valide"
    ? value
    : null;
}

export const WEAPONS: { value: Weapon; label: string }[] = [
  { value: "sp22", label: "SIG SAUER SP 22" },
  { value: "ump9", label: "HK UMP 9" },
  { value: "t7", label: "T7 – Taser" },
];

export const QUALIFICATIONS: { value: Qualification; label: string; full: string }[] = [
  { value: "OPJ", label: "OPJ", full: "Officier de police judiciaire" },
  { value: "APJ", label: "APJ", full: "Agent de police judiciaire" },
  { value: "APJA", label: "APJA", full: "Agent de police judiciaire adjoint" },
];

export const INTERVENTION_MOTIFS = ["Braquage de supérette", "Braquage ATM", "Braquage de banque", "Braquage de bijouterie", "Braquage de locker", "Prise d’otage", "Refus d’obtempérer", "Vol à main armée", "Violence volontaire", "VIF", "Accident de la voie publique"];
export const INTERVENTION_LIEUX = ["Secteur Saint Ouen", "Secteur Aubervilliers", "Secteur Bobigny", "Secteur Saint Denis", "Secteur Stains", "Secteur Aulnay-Sous-Bois", "Secteur Epinay sur Seine", "Secteur Argenteuil", "Secteur Villepinte", "Quartier Les 3000", "Cité Athéna", "Cité Busserine", "Cité Beudautte", "Cité Goutte-d'Or", "Cité Rose", "Quartier Courneuve", "Cité Les Quatres Tours", "Cité Epinay sur Seine", "Cité Barbes BA", "Cité Barbes BB"];


/** Propositions courantes ; « Autre grade » laisse la saisie libre. */
export const GRADES = [
  "Gardien Stagiaire",
  "Gardien Titulaire",
  "Gardien Principale",
  "Brigadier",
  "Brigadier Chef",
  "Brigadier Chef Principal",
  "Chef de service Stagiaire",
  "Chef de Service",
  "Chef de Service de classe Supérieur",
  "Chef de service de classe Exceptionnelle",
  "Chef de Police",
  "Directeur Adjoint",
  "Directeur",
];

export const STATUS_LABEL: Record<Status, string> = {
  depose: "Déposé",
  a_corriger: "À corriger",
  valide: "Vu et approuvé par la direction",
};
