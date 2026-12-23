"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";

/** Filtre pendant la frappe ; sans JavaScript, la touche Entrée suffit. */
export function SearchBox({
  value,
  hidden,
}: {
  value: string;
  /** Filtres actifs, à conserver dans l'adresse. */
  hidden: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function search(q: string) {
    const params = new URLSearchParams(hidden);
    if (q.trim()) params.set("q", q.trim());
    startTransition(() => router.replace(`/rapports?${params}`, { scroll: false }));
  }

  return (
    <form
      role="search"
      action="/rapports"
      onSubmit={(event) => {
        event.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        search(new FormData(event.currentTarget).get("q")?.toString() ?? "");
      }}
    >
      {Object.entries(hidden).map(([name, text]) => (
        <input key={name} type="hidden" name={name} value={text} />
      ))}
      <input
        type="search"
        name="q"
        defaultValue={value}
        aria-label="Rechercher un rapport"
        aria-busy={pending}
        placeholder="Numéro, agent, RIO, mot du rapport"
        autoComplete="off"
        onChange={(event) => {
          const q = event.target.value;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => search(q), 250);
        }}
        className="champ border-white! text-encre!"
      />
    </form>
  );
}
