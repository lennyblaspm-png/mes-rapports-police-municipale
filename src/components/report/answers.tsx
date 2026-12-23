import type { ReactNode } from "react";
import { Cross, QuestionBox } from "@/components/sheet";
import { SignatureImage } from "@/components/signature-image";
import { formatLong } from "@/lib/dates";
import { KINDS, QUALIFICATIONS, WEAPONS, type QuestionId } from "@/lib/reports/kinds";
import type { ReportDetail, Video } from "@/lib/reports/store";
import type {
  InterventionAnswers,
  SeizedItem,
  SeizureAnswers,
  ShootingAnswers,
} from "@/lib/reports/types";
import { formatSize } from "@/lib/upload-client";

/** Le rapport rempli, dans le même ordre et avec les mêmes cases que le formulaire. */
export function ReportAnswers({ report }: { report: ReportDetail }) {
  const answers = answersOf(report);
  return (
    <div className="cadre">
      {KINDS[report.kind].questions.map((question, index) => (
        <QuestionBox
          key={question.id}
          number={index + 1}
          question={{ ...question, optional: undefined }}
          long={["circonstances", "intervention", "resume", "explicatif", "objets"].includes(question.id)}
        >
          {answers[question.id]}
        </QuestionBox>
      ))}
    </div>
  );
}

function answersOf(report: ReportDetail): Partial<Record<QuestionId, ReactNode>> {
  const common = {
    identite: (
      <div className="space-y-3">
        <p className="reponse leading-snug">
          <strong>{report.agentName}</strong>
          {`\nRIO ${report.rio}, ${report.grade}`}
        </p>
        <Boxes options={[{ label: "Identité confirmée", on: true }]} />
      </div>
    ),
    date: <Text>{formatLong(report.occurredAt)}</Text>,
  };

  if (report.kind === "tir") {
    const a = report.answers as ShootingAnswers;
    return {
      ...common,
      armes: (
        <Boxes options={WEAPONS.map((w) => ({ label: w.label, on: a.armes.includes(w.value) }))} />
      ),
      balles: (
        <p className="reponse titre w-fit min-w-20 text-center text-4xl! font-extrabold!">
          {a.balles}
        </p>
      ),
      ldCsi: <YesNo value={a.ldCsi} />,
      ldCp: <YesNo value={a.ldCp} />,
      video: <VideoAnswer video={report.video} link={a.videoLien} />,
      circonstances: <Text>{a.circonstances}</Text>,
    };
  }
  if (report.kind === "intervention") {
    const a = report.answers as InterventionAnswers;
    return {
      ...common,
      motif: <Text>{a.motif}</Text>,
      resume: <Text>{a.resume}</Text>,
      lieu: <Boxes options={a.lieu.map((label) => ({ label, on: true }))} />,
      renfort: <YesNo value={a.renfort} />,
    };
  }
  const a = report.answers as SeizureAnswers;
  return {
    ...common,
    qualification: (
      <Boxes
        options={QUALIFICATIONS.map((q) => ({ label: q.label, on: a.qualification === q.value }))}
      />
    ),
    explicatif: <Text>{a.explicatif}</Text>,
    objets: <Items items={a.objets} />,
    signature: (
      <div className="w-fit max-w-full min-w-64 overflow-hidden bg-white">
        <SignatureImage signature={a.signature} name={report.agentName} />
      </div>
    ),
  };
}

function Text({ children }: { children: string }) {
  return <p className="reponse">{children}</p>;
}

function Boxes({ options }: { options: { label: string; on: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-9 gap-y-3 pt-1">
      {options.map((option) => (
        <li key={option.label} className="flex items-center gap-3 font-bold">
          <Cross on={option.on} />
          {option.label}
          <span className="sr-only">{option.on ? "(coché)" : "(non coché)"}</span>
        </li>
      ))}
    </ul>
  );
}

function YesNo({ value }: { value: boolean }) {
  return (
    <Boxes
      options={[
        { label: "OUI", on: value },
        { label: "NON", on: !value },
      ]}
    />
  );
}

function Items({ items }: { items: SeizedItem[] }) {
  return (
    <table className="w-full bg-white text-left text-lg">
      <thead className="border-b-2 border-encre text-base">
        <tr>
          <th scope="col" className="w-24 px-3.5 py-1.5 font-semibold">
            Quantité
          </th>
          <th scope="col" className="px-3.5 py-1.5 font-semibold">
            Objet
          </th>
        </tr>
      </thead>
      <tbody className="font-medium text-stylo">
        {items.map((item, index) => (
          <tr key={index} className="border-b border-reglure last:border-0">
            <td className="px-3.5 py-2 tabular-nums">{item.quantite}</td>
            <td className="px-3.5 py-2 [overflow-wrap:anywhere]">{item.designation}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function VideoAnswer({ video, link }: { video: Video | null; link: string | null }) {
  if (!video && !link) return <p>Aucune vidéo jointe.</p>;
  return (
    <div className="space-y-3">
      {video && (
        <div>
          <video
            src={`/api/uploads/${video.id}#t=0.1`}
            controls
            playsInline
            preload="metadata"
            className="hors-impression aspect-video w-full max-w-2xl bg-encre"
          />
          <p className="mt-2 [overflow-wrap:anywhere]">
            {video.fileName}, {formatSize(video.size)}.{" "}
            <a
              href={`/api/uploads/${video.id}?telecharger=1`}
              className="lien hors-impression"
              download
            >
              Télécharger
            </a>
          </p>
        </div>
      )}
      {link && (
        <p className="reponse">
          <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="lien">
            {link}
          </a>
        </p>
      )}
    </div>
  );
}
