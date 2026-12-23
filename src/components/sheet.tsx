import type { ReactNode } from "react";
import type { Question } from "@/lib/reports/kinds";
import type { Kind } from "@/lib/reports/types";

/** Case de formulaire papier, barrée d'une croix au stylo quand elle est cochée. */
export function Cross({ on, small, children }: { on: boolean; small?: boolean; children?: ReactNode }) {
  return (
    <span className={small ? "croix croix-petite" : "croix"} data-on={on} aria-hidden>
      {children}
      <svg viewBox="0 0 36 36">
        <path d="M7 7c6 5 15 13 23 23" pathLength={1} />
        <path d="M30 5C21 12 12 21 6 31" pathLength={1} />
      </svg>
    </span>
  );
}

/**
 * Feuille de couleur avec sa souche détachable, toujours à gauche sur grand
 * écran. Sur mobile, elle suit l'ordre du document : l'avancement en tête
 * pendant la saisie, l'historique et les actions après la lecture.
 */
export function Sheet({
  kind,
  stub,
  progress,
  children,
}: {
  kind: Kind;
  stub: ReactNode;
  progress?: boolean;
  children: ReactNode;
}) {
  const holes = <span className="perforation hors-impression" aria-hidden />;
  const body = <div className="corps">{children}</div>;
  return (
    <div className={`feuille feuille-page ${progress ? "formulaire-officiel" : ""}`} data-kind={kind}>
      {progress ? (
        <>
          <div className="souche souche-suivie hors-impression">{stub}</div>
          {holes}
          {body}
        </>
      ) : (
        <>
          {body}
          {holes}
          <div className="souche hors-impression">{stub}</div>
        </>
      )}
    </div>
  );
}

export function QuestionBox({
  number,
  question,
  error,
  long,
  extra,
  children,
}: {
  number: number;
  question: Question;
  error?: string;
  /** Complément placé après l'éventuelle erreur. */
  extra?: ReactNode;
  /** Réponse pouvant dépasser une page à l'impression. */
  long?: boolean;
  children: ReactNode;
}) {
  const { id, label, optional } = question;
  return (
    <section
      id={`q-${id}`}
      role="group"
      aria-labelledby={`t-${id}`}
      aria-describedby={error ? `e-${id}` : undefined}
      className={long ? "case case-longue" : "case"}
    >
      <span className="case-numero" aria-hidden>
        {number}
      </span>
      <h2 id={`t-${id}`} className="case-titre">
        {label}
        {optional && <span className="font-normal"> (facultatif)</span>}
      </h2>
      <div className="case-corps">
        {children}
        {error && (
          <p id={`e-${id}`} className="erreur">
            {error}
          </p>
        )}
        {extra}
      </div>
    </section>
  );
}
