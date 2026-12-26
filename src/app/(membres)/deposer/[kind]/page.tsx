import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/form/report-form";
import { maxVideoBytes } from "@/lib/config";
import { dateToParisInput } from "@/lib/dates";
import { requireDiscordMember } from "@/lib/guard";
import { personName } from "@/lib/names";
import { KINDS, asKind } from "@/lib/reports/kinds";
import { emptyValues } from "@/lib/reports/validate";

type Props = { params: Promise<{ kind: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const kind = asKind((await params).kind);
  return { title: kind ? KINDS[kind].title : "Page introuvable" };
}

export default async function NewReportPage({ params }: Props) {
  const kind = asKind((await params).kind);
  if (!kind) notFound();
  const user = await requireDiscordMember(`/deposer/${kind}`);

  const initial = emptyValues(dateToParisInput(new Date()), user.identity);
  // Premier rapport : le pseudo du serveur Discord sert de point de départ.
  if (!user.identity) initial.nom = personName(user.displayName);

  return (
    <ReportForm
      kind={kind}
      userId={user.id}
      initial={initial}
      identityKnown={user.identity !== null}
      isReviewer={user.isReviewer}
      maxVideoBytes={maxVideoBytes}
    />
  );
}
