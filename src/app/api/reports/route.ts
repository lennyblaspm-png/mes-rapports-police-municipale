import { apiMember } from "@/lib/guard";
import { jsonError, readJson } from "@/lib/http";
import { asKind } from "@/lib/reports/kinds";
import { FieldError, createReport } from "@/lib/reports/store";
import { notifyReport } from "@/lib/webhooks";
import { isUuid, parseReport } from "@/lib/reports/validate";

const INCOMPLETE = "Certaines réponses manquent ou sont à corriger.";

export async function POST(request: Request) {
  const user = await apiMember(request);
  if (user instanceof Response) return user;

  const body = await readJson(request);
  const kind = asKind(body.kind);
  if (!kind) return jsonError(400, "Type de rapport inconnu.");

  const parsed = parseReport(kind, body.values);
  if (!parsed.ok) return jsonError(422, INCOMPLETE, parsed.errors);

  try {
    const report = await createReport(user, kind, parsed.value, isUuid(body.id) ? body.id : null);
    await notifyReport(kind, report.reference, report.id, request.headers);
    return Response.json({ id: report.id, reference: report.reference }, { status: 201 });
  } catch (error) {
    if (error instanceof FieldError) return jsonError(422, INCOMPLETE, error.fields);
    throw error;
  }
}
