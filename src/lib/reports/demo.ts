import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports, users } from "@/db/schema";
import { dateToParisInput } from "../dates";
import { createReport } from "./store";
import type { Kind, Status } from "./types";
import { emptyValues, parseReport, type FormValues } from "./validate";

/** Personnages et faits fictifs, visibles seulement sans configuration Discord. */
const PEOPLE = [
  { id: "demo-agent", nom: "Marine Dupont", rio: "1093217", grade: "Gardien de la paix", chef: false },
  { id: "demo-chef", nom: "Karim Lefèvre", rio: "1048862", grade: "Commandant", chef: true },
  { id: "demo-yanis", nom: "Yanis Moreau", rio: "1107745", grade: "Brigadier-chef", chef: false },
  { id: "demo-sofia", nom: "Sofia Bernard", rio: "1081530", grade: "Gardien de la paix", chef: false },
];

type Sample = {
  author: string;
  kind: Kind;
  hoursAgo: number;
  status: Status;
  note?: string;
  values: Partial<FormValues>;
};

/** Du plus ancien au plus récent, pour que les numéros se suivent. */
const SAMPLES: Sample[] = [
  {
    author: "demo-yanis",
    kind: "saisie",
    hoursAgo: 146,
    status: "valide",
    values: {
      qualification: "OPJ",
      explicatif:
        "Perquisition au domicile d’un individu interpellé la veille pour vol avec effraction. Les objets correspondent à la liste fournie par le plaignant. Inventaire réalisé en présence de l’intéressé.",
      objets: [
        { quantite: "1", designation: "Ordinateur portable gris, coque rayée" },
        { quantite: "1", designation: "Montre à bracelet cuir" },
        { quantite: "2", designation: "Pied-de-biche" },
      ],
      signature: { mode: "texte", texte: "Yanis Moreau" },
    },
  },
  {
    author: "demo-agent",
    kind: "intervention",
    hoursAgo: 98,
    status: "valide",
    values: {
      intervention:
        "Accident matériel entre un scooter et une voiture, angle avenue de la Gare.\nCirculation régulée pendant vingt minutes, constat rempli par les deux conducteurs. Aucun blessé.",
      renfort: "non",
    },
  },
  {
    author: "demo-agent",
    kind: "tir",
    hoursAgo: 51,
    status: "a_corriger",
    note: "Précisez la distance au moment du tir et l’heure de prise en charge par les secours.",
    values: {
      armes: ["t7"],
      balles: "0",
      ldCsi: "oui",
      ldCp: "non",
      circonstances:
        "Individu agité, armé d’un tournevis, dans un hall d’immeuble. Il a refusé de lâcher l’objet malgré plusieurs ordres et s’est avancé vers nous.\nJ’ai utilisé le T7 une fois. L’individu a été maîtrisé et menotté.",
    },
  },
  {
    author: "demo-sofia",
    kind: "intervention",
    hoursAgo: 27,
    status: "depose",
    values: {
      intervention:
        "Rixe à la sortie d’un bar, rue des Lilas. Une dizaine de personnes à notre arrivée.\nRenfort demandé à TN93. Groupe dispersé, deux interpellations, une victime légère prise en charge par les pompiers.",
      renfort: "oui",
    },
  },
  {
    author: "demo-agent",
    kind: "saisie",
    hoursAgo: 22,
    status: "valide",
    values: {
      qualification: "APJ",
      explicatif:
        "Contrôle d’un véhicule stationné moteur tournant, parking du stade. Forte odeur de cannabis à l’ouverture de la portière.\nFouille réalisée en présence du conducteur, objets remis à l’OPJ de permanence.",
      objets: [
        { quantite: "3", designation: "Sachet d’herbe de cannabis" },
        { quantite: "1", designation: "Balance de précision" },
        { quantite: "2", designation: "Téléphone portable" },
      ],
      signature: { mode: "texte", texte: "Marine Dupont" },
    },
  },
  {
    author: "demo-yanis",
    kind: "tir",
    hoursAgo: 3,
    status: "depose",
    values: {
      armes: ["sp22"],
      balles: "2",
      ldCsi: "oui",
      ldCp: "oui",
      circonstances:
        "Refus d’obtempérer rue des Lilas. Après deux sommations, le conducteur a accéléré vers mon équipière placée devant le véhicule.\nJ’ai tiré deux fois en direction du moteur. Le véhicule s’est arrêté une vingtaine de mètres plus loin. Conducteur interpellé, aucun blessé.",
    },
  },
];

export async function ensureDemo(): Promise<void> {
  await db
    .insert(users)
    .values(
      PEOPLE.map((p) => ({
        id: p.id,
        username: p.id,
        displayName: p.nom,
        hasRole: true,
        isReviewer: p.chef,
        isDemo: true,
        agentName: p.nom,
        rio: p.rio,
        grade: p.grade,
      })),
    )
    .onConflictDoNothing();

  const [existing] = await db
    .select({ total: count() })
    .from(reports)
    .where(eq(reports.isDemo, true));
  if (existing.total > 0) return;

  for (const [index, sample] of SAMPLES.entries()) {
    const person = PEOPLE.find((p) => p.id === sample.author)!;
    const when = new Date(Date.now() - sample.hoursAgo * 3_600_000);
    const parsed = parseReport(sample.kind, {
      ...emptyValues(dateToParisInput(when), person),
      confirme: true,
      ...sample.values,
    });
    if (!parsed.ok) throw new Error(`Exemple invalide : ${JSON.stringify(parsed.errors)}`);

    // Identifiant fixe : deux ouvertures simultanées ne créent pas de doublon.
    const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
    await createReport({ id: person.id, isDemo: true }, sample.kind, parsed.value, id);
    const reviewed = sample.status !== "depose";
    await db
      .update(reports)
      .set({
        status: sample.status,
        createdAt: new Date(when.getTime() + 40 * 60_000),
        editedAt: null,
        reviewedAt: reviewed ? new Date(when.getTime() + 9 * 3_600_000) : null,
        reviewedById: reviewed ? "demo-chef" : null,
        reviewNote: sample.note ?? null,
      })
      .where(eq(reports.id, id));
  }
}
