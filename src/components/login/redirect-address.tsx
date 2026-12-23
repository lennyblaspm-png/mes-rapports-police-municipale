"use client";

import { useRef, useState, useSyncExternalStore } from "react";

const never = () => () => {};

/** Adresse exacte à déclarer chez Discord, lue dans la barre du navigateur. */
export function RedirectAddress({ serverOrigin }: { serverOrigin: string }) {
  const origin = useSyncExternalStore(
    never,
    () => window.location.origin,
    () => serverOrigin,
  );
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const address = `${origin}/api/auth/callback`;

  async function copy() {
    field.current?.select();
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers bloqué : le texte est sélectionné, il reste à le copier.
    }
  }

  return (
    <span className="mt-3 flex flex-col gap-2">
      <input
        ref={field}
        readOnly
        aria-label="Adresse de redirection"
        value={address}
        onFocus={(event) => event.target.select()}
        className="champ text-base"
      />
      <button type="button" onClick={copy} className="btn btn-encre">
        {copied ? "Adresse copiée" : "Copier l’adresse"}
      </button>
    </span>
  );
}
