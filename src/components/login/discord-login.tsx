"use client";

import { useSyncExternalStore } from "react";
import { DiscordMark } from "@/components/brand";

const never = () => () => {};

/** Discord interdit l'affichage dans un cadre : on ouvre alors un nouvel onglet. */
export function DiscordLogin({ ready, next }: { ready: boolean; next: string | null }) {
  const framed = useSyncExternalStore(
    never,
    () => window.self !== window.top,
    () => false,
  );

  if (!ready) {
    return (
      <>
        <button
          type="button"
          disabled
          aria-describedby="discord-inactif"
          className="btn btn-discord min-h-14 px-7 text-xl"
        >
          <DiscordMark />
          Se connecter avec Discord
        </button>
        <p id="discord-inactif" className="mt-3 max-w-md leading-snug">
          Ce bouton s’activera dès que l’application Discord sera branchée.{" "}
          <a href="#brancher" className="lien">
            Voir les trois étapes
          </a>
        </p>
      </>
    );
  }
  return (
    <a
      href={`/api/auth/login${next ? `?suite=${encodeURIComponent(next)}` : ""}`}
      target={framed ? "_blank" : undefined}
      className="btn btn-discord min-h-14 px-7 text-xl"
    >
      <DiscordMark />
      Se connecter avec Discord
    </a>
  );
}
