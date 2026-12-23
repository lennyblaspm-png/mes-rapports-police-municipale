import { KINDS } from "@/lib/reports/kinds";
import type { Kind } from "@/lib/reports/types";

/** De l'arrière vers l'avant. */
const ORDER: Kind[] = ["saisie", "intervention", "tir"];

/** Les trois vrais questionnaires, en éventail. Purement visuel. */
export function SheetStack() {
  return (
    <div aria-hidden className="liasse">
      {ORDER.map((kind) => (
        <div key={kind} className="feuille liasse-feuille" data-kind={kind}>
          <span className="perforation" />
          <p className="titre px-3 pt-2 pb-3 text-[1.8rem] whitespace-nowrap lg:px-4 lg:text-[2.75rem]">
            {KINDS[kind].title}
          </p>
          <div className="cadre mx-3 mb-4 lg:mx-4 lg:mb-5">
            {KINDS[kind].questions.map((question, index) => (
              <p key={question.id} className="mini-case">
                <span>{index + 1}</span>
                {question.short}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
