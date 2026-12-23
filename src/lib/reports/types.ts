export type Kind = "tir" | "intervention" | "saisie";

/** depose = en attente de relecture, a_corriger = renvoyé à l'agent, valide = verrouillé. */
export type Status = "depose" | "a_corriger" | "valide";

export type Weapon = "sp22" | "ump9" | "t7";
export type Qualification = "OPJ" | "APJ" | "APJA";

export type Identity = { nom: string; rio: string; grade: string };

/** Tracé vectoriel (points x,y à plat, repère 600 x 220) ou nom écrit au clavier. */
export type Signature =
  | { mode: "trace"; traits: number[][] }
  | { mode: "texte"; texte: string };

export type SeizedItem = { quantite: number; designation: string };

export type ShootingAnswers = {
  armes: Weapon[];
  balles: number;
  ldCsi: boolean;
  ldCp: boolean;
  videoLien: string | null;
  circonstances: string;
};

export type InterventionAnswers = {
  motif: string;
  resume: string;
  lieu: string[];
  renfort: boolean;
};

export type SeizureAnswers = {
  qualification: Qualification;
  explicatif: string;
  objets: SeizedItem[];
  signature: Signature;
};

export type Answers = ShootingAnswers | InterventionAnswers | SeizureAnswers;
