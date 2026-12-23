import { apiMember } from "@/lib/guard";
import { jsonError, readJson } from "@/lib/http";
import { FieldError, deleteReport, editReport, reviewReport } from "@/lib/reports/store";
import { isUuid, parseReport } from "@/lib/reports/validate";

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = "Rapport introuvable.";
const INCOMPLETE = "Certaines réponses manquent ou sont à corriger.";

/** Correction par l'agent. */
export async function PUT(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const body = await readJson(request);
  try {
    const report = await editReport(id, user, (kind) => {
      const parsed = parseReport(kind, body.values);
      if (!parsed.ok) throw new FieldError(parsed.errors);
      return parsed.value;
    });
    if (!report) return jsonError(403, "Ce rapport ne peut plus être modifié.");
    return Response.json({ id: report.id, reference: report.reference });
  } catch (error) {
    if (error instanceof FieldError) return jsonError(422, INCOMPLETE, error.fields);
    throw error;
  }
}

/** Relecture : valider, renvoyer pour correction, rouvrir. */
export async function PATCH(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const { action, note, version } = await readJson(request);
  if (action !== "valider" && action !== "renvoyer" && action !== "rouvrir") {
    return jsonError(400, "Action inconnue.");
  }
  const text = typeof note === "string" ? note.replace(/\u0000/g, "").trim().slice(0, 2000) : "";
  if (action === "renvoyer" && !text) {
    return jsonError(422, "Expliquez ce qui est à corriger.");
  }

  const outcome = await reviewReport(id, user, action, text || null, String(version));
  if (outcome === "refuse") return jsonError(403, "Vous ne pouvez pas relire ce rapport.");
  if (outcome === "modifie") {
    return jsonError(409, "Le rapport a changé pendant votre lecture. Rechargez la page.");
  }
  return Response.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Context) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);
  if (!(await deleteReport(id, user))) {
    return jsonError(403, "Vous ne pouvez pas supprimer ce rapport.");
  }
  return Response.json({ ok: true });
}
