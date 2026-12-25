import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ReportActions } from "@/components/report/actions";
import { ReportAnswers } from "@/components/report/answers";
import { CleanUrl } from "@/components/report/clean-url";
import { Sheet } from "@/components/sheet";
import { formatShort } from "@/lib/dates";
import { requireMember } from "@/lib/guard";
import { KINDS } from "@/lib/reports/kinds";
import {
  canDelete,
  canEdit,
  canReview,
  getReport,
  versionOf,
  type ReportDetail,
} from "@/lib/reports/store";
import type { Status } from "@/lib/reports/types";
import { isUuid } from "@/lib/reports/validate";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ depose?: string }>;
};

/** Partagé entre le titre et la page, pour ne lire le rapport qu'une fois. */
const loadReport = cache(async (id: string) => {
  const user = await requireMember(`/rapports/${id}`);
  return { user, report: isUuid(id) ? await getReport(id, user) : null };
});

/** Le titre sert de nom de fichier quand on enregistre en PDF. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { report } = await loadReport((await params).id);
  return report
    ? { title: { absolute: `${report.reference} ${report.agentName}` } }
    : { title: "Rapport introuvable" };
}

const STAMP: Record<Status, string> = {
  depose: "DÉPOSÉ",
  a_corriger: "À CORRIGER",
  valide: "VU ET APPROUVÉ PAR LA DIRECTION",
};

export default async function ReportPage({ params, searchParams }: Props) {
  const { user, report } = await loadReport((await params).id);
  if (!report) notFound();

  const justFiled = (await searchParams).depose === "1" && report.authorId === user.id;
  const def = KINDS[report.kind];

  return (
    <Sheet
      kind={report.kind}
      stub={
        <div className="space-y-6 max-[59.99rem]:px-3 max-[59.99rem]:pt-5 max-[59.99rem]:pb-7 sm:max-[59.99rem]:px-8">
          <p className="titre hidden text-[6.5rem] leading-[0.75]! min-[60rem]:block" aria-hidden>
            {def.code}
          </p>
          <History report={report} />
          <ReportActions
            id={report.id}
            status={report.status}
            version={versionOf(report)}
            canEdit={canEdit(report, user)}
            canReview={canReview(report, user)}
            canDelete={canDelete(report, user)}
          />
        </div>
      }
    >
      {justFiled && <CleanUrl />}
      <article className="rapport-officiel">
      <aside className="rapport-entete" aria-label="En-tête du rapport">
        <img src="/logos/police-municipale.png" alt="Police municipale" className="rapport-embleme" />
        <p>RÉPUBLIQUE FRANÇAISE</p><p>MAIRIE · POLICE MUNICIPALE</p><p>DIRECTION DE LA POLICE MUNICIPALE</p>
        <hr />
        <strong>{def.title.toLocaleUpperCase("fr-FR")}</strong>
        <p className="rapport-reference">N° {report.reference}</p>
        <p>Date : {formatShort(report.occurredAt)}</p>
        <p>Agent : {report.agentName}</p>
        <p>RIO : {report.rio}</p>
      </aside>
      <div className="rapport-document">
      <header className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-5">
        <div>
          <div>
            <p className="rapport-surtitre">POLICE MUNICIPALE · {def.code}</p>
            <h1 className="rapport-titre">{def.title}</h1>
            <p className="rapport-reference-principale">N° {report.reference}</p>
          </div>
        </div>
        <p
          className={`tampon ${justFiled ? "tampon-neuf" : ""} mr-1 mb-1 text-[2.5rem]`}
          data-status={report.status}
        >
          {STAMP[report.status]}
          <span className="block text-lg font-bold">
            {formatShort(report.reviewedAt ?? report.editedAt ?? report.createdAt)}
          </span>
        </p>
      </header>

      {justFiled && (
        <p role="status" className="hors-impression mb-5 bg-white px-4 py-3 text-lg">
          <strong>C’est déposé.</strong> Gardez le numéro {report.reference}, il identifie ce
          rapport.
        </p>
      )}
      {report.reviewNote && (
        <div className="mb-5 border-2 border-rouge bg-white px-4 py-3">
          <p className="font-bold text-rouge">
            {report.status === "a_corriger" ? "À corriger" : "Correction demandée avant ce dépôt"}
          </p>
          <p className="whitespace-pre-wrap">{report.reviewNote}</p>
          {report.status === "a_corriger" && canEdit(report, user) && (
            <Link
              href={`/rapports/${report.id}/modifier`}
              className="btn btn-encre hors-impression mt-3 min-[60rem]:hidden"
            >
              Corriger le rapport
            </Link>
          )}
        </div>
      )}

      <ReportAnswers report={report} />
      <div className="mt-4 hidden print:block">
        <History report={report} />
      </div>
      </div>
      </article>
    </Sheet>
  );
}

function History({ report }: { report: ReportDetail }) {
  const events = [
    { label: "Déposé par", who: report.authorName, when: report.createdAt },
    report.editedAt && { label: "Modifié par", who: report.authorName, when: report.editedAt },
    report.reviewedAt && {
      label: report.status === "valide" ? "Vu et approuvé par la direction" : "Renvoyé par",
      who: report.reviewerName ?? "un responsable",
      when: report.reviewedAt,
    },
  ].filter((event) => event !== null);
  return (
    <ul className="space-y-3 text-base leading-snug print:flex print:gap-10 print:space-y-0">
      {events.map((event) => (
        <li key={event.label}>
          {event.label} <strong>{event.who}</strong>
          <br />
          {formatShort(event.when)}
        </li>
      ))}
    </ul>
  );
}
