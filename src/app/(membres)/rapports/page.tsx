import type { Metadata } from "next";
import Link from "next/link";
import { Ledger } from "@/components/ledger";
import { SearchBox } from "@/components/report/search-box";
import { Cross } from "@/components/sheet";
import { requireMember } from "@/lib/guard";
import { KIND_LIST, asKind, asStatus } from "@/lib/reports/kinds";
import { listReports } from "@/lib/reports/store";
import type { Status } from "@/lib/reports/types";

export const metadata: Metadata = { title: "Rapports" };

const PAGE_SIZE = 20;

type Search = { type?: string; statut?: string; q?: string; page?: string; miens?: string };

const TABS: { status: Status | null; label: string }[] = [
  { status: null, label: "Tous" },
  { status: "depose", label: "Déposés" },
  { status: "a_corriger", label: "À corriger" },
  { status: "valide", label: "Approuvés par la direction" },
];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const raw = await searchParams;
  const asked = new URLSearchParams(
    Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
  const user = await requireMember(`/rapports${asked.size > 0 ? `?${asked}` : ""}`);
  const kind = asKind(raw.type);
  const status = asStatus(raw.statut);
  const q = (asked.get("q") ?? "").slice(0, 100);
  const mine = user.isReviewer && !user.isDirection && raw.miens === "1";
  const seesUnit = user.isDirection || (user.isReviewer && !mine);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(asked.get("page") ?? "1", 10) || 1));

  const result = await listReports(user, { kind, status, q, page, pageSize: PAGE_SIZE, mine });
  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  /** Les filtres vivent dans l'adresse : une vue filtrée se partage telle quelle. */
  const active: Record<string, string> = {
    ...(kind ? { type: kind } : {}),
    ...(status ? { statut: status } : {}),
    ...(mine ? { miens: "1" } : {}),
  };
  const href = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams({ ...active, ...(q ? { q } : {}) });
    for (const [name, value] of Object.entries(changes)) {
      if (value) params.set(name, value);
      else params.delete(name);
    }
    return `/rapports${params.size > 0 ? `?${params}` : ""}`;
  };
  const filtered = Boolean(kind || status || q || mine);

  return (
    <div>
      <h1 className="titre px-4 pt-4 pb-6 text-[clamp(3.25rem,9vw,5.5rem)] sm:px-0">
        {seesUnit ? "Rapports de l’unité" : "Mes rapports"}
      </h1>

      <div className="space-y-4 px-4 pb-5 sm:px-0">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <SearchBox value={q} hidden={active} />
          <ul className="flex flex-wrap gap-2">
            {KIND_LIST.map((def) => {
              const on = kind === def.slug;
              return (
                <li key={def.slug}>
                  <Link
                    href={href({ type: on ? null : def.slug })}
                    aria-current={on ? "true" : undefined}
                    scroll={false}
                    data-kind={def.slug}
                    className="feuille flex h-12 items-center gap-2.5 px-3 font-bold"
                  >
                    <Cross on={on} small />
                    {def.short}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 max-sm:text-base sm:gap-x-6">
            {TABS.map((tab) => {
              const on = status === tab.status;
              const total = tab.status ? result.byStatus[tab.status] : result.all;
              return (
                <li key={tab.label}>
                  <Link
                    href={href({ statut: tab.status })}
                    aria-current={on ? "true" : undefined}
                    scroll={false}
                    className={`flex gap-2 border-b-4 py-1.5 font-bold ${
                      on ? "border-white" : "border-transparent text-brume hover:text-white"
                    }`}
                  >
                    {tab.label}
                    <span className="font-normal tabular-nums">{total}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {user.isReviewer && (
            <Link href={href({ miens: mine ? null : "1" })} scroll={false} className="lien">
              {mine ? "Voir toute l’unité" : "Voir seulement les miens"}
            </Link>
          )}
        </div>
      </div>

      {result.items.length > 0 ? (
        <Ledger items={result.items} showAgent={seesUnit} />
      ) : (
        <div className="notice px-5 py-10 text-lg">
          {filtered ? (
            <>
              Aucun rapport ne correspond.{" "}
              <Link href="/rapports" className="lien">
                Tout afficher
              </Link>
            </>
          ) : user.isDirection ? (
            "Aucun rapport pour l’instant."
          ) : (
            <>
              Aucun rapport pour l’instant.{" "}
              <Link href="/deposer" className="lien">
                Déposer le premier
              </Link>
            </>
          )}
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between px-4 pt-5 sm:px-0" aria-label="Pages">
          {page > 1 ? (
            <Link href={href({ page: page > 2 ? String(page - 1) : null })} className="lien">
              Page précédente
            </Link>
          ) : (
            <span />
          )}
          <span className="tabular-nums">
            Page {page} sur {pages}
          </span>
          {page < pages ? (
            <Link href={href({ page: String(page + 1) })} className="lien">
              Page suivante
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
