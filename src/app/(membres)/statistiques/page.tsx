import type { Metadata } from "next";
import { and, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireReviewer } from "@/lib/guard";

export const metadata: Metadata = { title: "Statistiques" };

export default async function StatisticsPage() {
  const user = await requireReviewer("/statistiques");
  const since = new Date(Date.now() - 7 * 86400_000);
  const recent = await db.select({ kind: reports.kind }).from(reports).where(and(eq(reports.isDemo, user.isDemo), gte(reports.occurredAt, since), ne(reports.kind, "intervention")));
  const weekly = { tir: 0, saisie: 0 };
  for (const row of recent) {
    if (row.kind !== "intervention") weekly[row.kind] += 1;
  }
  const weeklyBars = Object.entries({ "Rapports de tir": weekly.tir, "Rapports de saisie": weekly.saisie });
  return <div className="space-y-12 px-4 pt-4 sm:px-0"><h1 className="titre text-[clamp(3.25rem,9vw,5.5rem)]">Statistiques</h1><section className="notice p-6"><h2 className="titre text-4xl">Rapports de la semaine</h2><p className="mb-5 text-encre-douce">7 derniers jours · {recent.length} rapport(s)</p><Bars values={weeklyBars} /></section></div>;
}

function Bars({ values }: { values: [string, number][] }) {
  const max = Math.max(1, ...values.map(([, count]) => count));
  if (!values.length) return <p>Aucune donnée sur cette période.</p>;
  return <ul className="space-y-3">{values.map(([label, count]) => <li key={label} className="grid grid-cols-[minmax(7rem,12rem)_1fr_2rem] items-center gap-3"><span className="text-base">{label}</span><span className="h-5 bg-reglure"><span className="block h-full bg-stylo" style={{ width: `${Math.max(count ? 5 : 0, count / max * 100)}%` }} /></span><strong className="tabular-nums">{count}</strong></li>)}</ul>;
}
