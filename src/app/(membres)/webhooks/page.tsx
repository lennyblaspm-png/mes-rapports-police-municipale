import type { Metadata } from "next";
import { requireReviewer } from "@/lib/guard";
import { webhookStatus } from "@/lib/webhooks";
import { KINDS } from "@/lib/reports/kinds";
import type { Kind } from "@/lib/reports/types";

export const metadata: Metadata = { title: "Webhooks Discord" };

const WEBHOOKS: { kind: Kind; variable: string }[] = [
  { kind: "tir", variable: "DISCORD_WEBHOOK_TIR" },
  { kind: "intervention", variable: "DISCORD_WEBHOOK_INTERVENTION" },
  { kind: "saisie", variable: "DISCORD_WEBHOOK_SAISIE" },
];

export default async function WebhooksPage() {
  await requireReviewer("/webhooks");
  const status = webhookStatus();
  return (
    <div className="space-y-8 px-4 pt-4 sm:px-0">
      <header>
        <p className="text-sm font-bold uppercase tracking-[.14em] text-brume">Administration</p>
        <h1 className="titre text-[clamp(3rem,8vw,5rem)]">Webhooks Discord</h1>
        <p className="mt-3 max-w-2xl text-brume">Associe un salon Discord à chaque catégorie. Les URL restent privées dans les variables Vercel.</p>
      </header>
      <section className="notice space-y-3 p-5 sm:p-7" aria-label="État des webhooks">
        {WEBHOOKS.map(({ kind, variable }) => (
          <div key={kind} className="flex flex-wrap items-center justify-between gap-3 border-b border-reglure py-3 last:border-0">
            <div><h2 className="font-bold">{KINDS[kind].title}</h2><code className="text-sm">{variable}</code></div>
            <span className={`mention ${status[kind] ? "text-vert" : "text-encre-douce"}`}>{status[kind] ? "Configuré" : "À configurer"}</span>
          </div>
        ))}
      </section>
      <section className="notice p-5 sm:p-7">
        <h2 className="titre text-3xl">Associer un salon</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-6">
          <li>Dans Discord, crée un webhook dans les paramètres du salon voulu et copie son URL.</li>
          <li>Dans Vercel, ouvre <strong>Settings → Environment Variables</strong> du projet.</li>
          <li>Ajoute la variable correspondante ci-dessus avec l’URL, pour <strong>Production</strong>, puis redéploie.</li>
        </ol>
        <p className="mt-4 border-l-4 border-stylo pl-3">À chaque dépôt, Discord affiche le type du nouveau rapport, mentionne les rôles 1489721119312445512 et 1489721106184016022, puis donne le lien du rapport. Le nom, le RIO et le contenu ne sont pas envoyés.</p>
        <p className="mt-3 text-sm text-encre-douce">Ne partage jamais une URL de webhook : elle permet de publier dans le salon.</p>
      </section>
    </div>
  );
}
