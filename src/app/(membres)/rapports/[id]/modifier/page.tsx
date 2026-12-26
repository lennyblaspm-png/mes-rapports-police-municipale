import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReportForm } from "@/components/form/report-form";
import { maxVideoBytes } from "@/lib/config";
import { dateToParisInput } from "@/lib/dates";
import { requireDiscordMember } from "@/lib/guard";
import { canEdit, getReport } from "@/lib/reports/store";
import { isUuid, valuesFromReport } from "@/lib/reports/validate";

export const metadata: Metadata = { title: "Corriger un rapport" };

export default async function EditReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireDiscordMember(`/rapports/${id}/modifier`);
  const report = isUuid(id) ? await getReport(id, user) : null;
  if (!report) notFound();
  if (!canEdit(report, user)) redirect(`/rapports/${id}`);

  return (
    <ReportForm
      kind={report.kind}
      userId={user.id}
      initial={valuesFromReport(
        report.kind,
        { nom: report.agentName, rio: report.rio, grade: report.grade },
        dateToParisInput(report.occurredAt),
        report.answers,
      )}
      identityKnown
      isReviewer={user.isReviewer}
      maxVideoBytes={maxVideoBytes}
      edit={{
        id: report.id,
        reference: report.reference,
        note: report.status === "a_corriger" ? report.reviewNote : null,
        video: report.video,
      }}
    />
  );
}
