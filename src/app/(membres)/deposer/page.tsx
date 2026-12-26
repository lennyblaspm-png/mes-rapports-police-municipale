import type { Metadata } from "next";
import Link from "next/link";
import { Ledger } from "@/components/ledger";
import { requireDiscordMember } from "@/lib/guard";
import { KIND_LIST } from "@/lib/reports/kinds";
import { listReports } from "@/lib/reports/store";

export const metadata: Metadata = { title: "Déposer un rapport" };

const LATEST = { kind: null, status: null, q: "", page: 1, pageSize: 5 };

export default async function DepositPage() {
  const user = await requireDiscordMember("/deposer");
  const [mine, pending] = await Promise.all([
    listReports(user, { ...LATEST, mine: true }),
    user.isReviewer
      ? listReports(user, { ...LATEST, status: "depose", mine: false })
      : Promise.resolve(null),
  ]);
  const toReview = pending?.items.filter((item) => item.authorId !== user.id) ?? [];

  return (
    <div className="space-y-14">
      <section>
        <h1 className="titre px-4 pt-4 pb-7 text-[clamp(3.25rem,9vw,5.5rem)] sm:px-0">
          Quel rapport déposez-vous&nbsp;?
        </h1>
        <ul className="grid gap-4 px-4 sm:px-0 md:grid-cols-3 md:gap-5">
          {KIND_LIST.filter((def) => def.slug !== "intervention").map((def) => (
            <li key={def.slug}>
              <Link
                href={`/deposer/${def.slug}`}
                className="feuille group flex h-full flex-col transition-transform duration-150 hover:-translate-y-1.5"
                data-kind={def.slug}
              >
                <span className="perforation mt-1" />
                <span className="flex items-center justify-between gap-4 px-5 pt-3 pb-4 md:block">
                  <span>
                    <h2 className="titre text-[2.75rem]">{def.title}</h2>
                    <span className="md:hidden">{def.questions.length} questions</span>
                  </span>
                  <span
                    aria-hidden
                    className="btn btn-encre group-hover:bg-stylo md:hidden"
                  >
                    Remplir
                  </span>
                </span>
                <span className="mx-5 mb-5 hidden flex-1 flex-col justify-between gap-6 md:flex">
                  <span className="cadre block">
                    {def.questions.map((question, index) => (
                      <span key={question.id} className="mini-case">
                        <span aria-hidden>{index + 1}</span>
                        {question.short}
                      </span>
                    ))}
                  </span>
                  <span aria-hidden className="btn btn-encre group-hover:bg-stylo">
                    Remplir
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {toReview.length > 0 && (
        <section>
          <SectionTitle title="À relire" href="/rapports?statut=depose" link="Tout voir" />
          <Ledger items={toReview} showAgent />
        </section>
      )}

      <section>
        <SectionTitle
          title="Vos derniers rapports"
          href={user.isReviewer ? "/rapports?miens=1" : "/rapports"}
          link={mine.all > mine.items.length ? `Voir les ${mine.all}` : null}
        />
        {mine.items.length > 0 ? (
          <Ledger items={mine.items} showAgent={false} />
        ) : (
          <p className="px-4 text-brume sm:px-0">
            Aucun rapport pour l’instant. Le premier apparaîtra ici avec son numéro.
          </p>
        )}
      </section>
    </div>
  );
}

function SectionTitle({ title, href, link }: { title: string; href: string; link: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 pb-3 sm:px-0">
      <h2 className="titre text-[2.5rem]">{title}</h2>
      {link && (
        <Link href={href} className="lien">
          {link}
        </Link>
      )}
    </div>
  );
}
