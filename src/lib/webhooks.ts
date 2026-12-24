import type { Kind } from "./reports/types";
import { publicOrigin } from "./http";

const ENV: Record<Kind, string> = {
  tir: "DISCORD_WEBHOOK_TIR",
  intervention: "DISCORD_WEBHOOK_INTERVENTION",
  saisie: "DISCORD_WEBHOOK_SAISIE",
};

export function webhookStatus() {
  return Object.fromEntries(Object.entries(ENV).map(([kind, name]) => [kind, Boolean(process.env[name]?.trim())])) as Record<Kind, boolean>;
}

function validWebhook(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["discord.com", "discordapp.com"].includes(url.hostname) && /^\/api\/webhooks\/\d+\//.test(url.pathname);
  } catch { return false; }
}

/** Envoie une notification minimale; les réponses nominatives restent dans le portail. */
export async function notifyReport(kind: Kind, reference: string, id: string, headers: Headers) {
  const url = process.env[ENV[kind]]?.trim();
  if (!url || !validWebhook(url)) return;
  const origin = publicOrigin(headers);
  const reportType: Record<Kind, string> = {
    tir: "de tir",
    intervention: "d’intervention",
    saisie: "de saisie",
  };
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `📝 Un nouveau rapport ${reportType[kind]} est apparu.\n<@&1489721119312445512> <@&1489721106184016022>\n[Ouvrir le rapport ${reference}](${origin}/rapports/${id})`,
        allowed_mentions: { parse: [], roles: ["1489721119312445512", "1489721106184016022"] },
      }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!response.ok) console.error(`[webhook] notification ${kind} refusée (${response.status})`);
  } catch (error) {
    console.error(`[webhook] notification ${kind} impossible`, error instanceof Error ? error.message : "erreur réseau");
  }
}
