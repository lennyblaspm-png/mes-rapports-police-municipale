"use client";

import { useRef } from "react";
import { MAX_ITEMS, type FormValues } from "@/lib/reports/validate";

type Item = FormValues["objets"][number];

/** Entrée ajoute la ligne suivante : on dresse la liste sans quitter le clavier. */
export function ItemsField({
  items,
  invalid,
  onChange,
}: {
  items: Item[];
  invalid: boolean;
  onChange: (items: Item[]) => void;
}) {
  const list = useRef<HTMLUListElement>(null);

  const change = (index: number, patch: Partial<Item>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const focusRow = (index: number) =>
    requestAnimationFrame(() =>
      list.current?.querySelectorAll<HTMLInputElement>("[data-designation]")[index]?.focus(),
    );

  function addAfter(index: number) {
    const next = items[index + 1];
    if (next && !next.designation.trim()) {
      focusRow(index + 1);
      return;
    }
    if (items.length >= MAX_ITEMS) return;
    onChange([
      ...items.slice(0, index + 1),
      { quantite: "1", designation: "" },
      ...items.slice(index + 1),
    ]);
    focusRow(index + 1);
  }

  return (
    <div className="space-y-3">
      <div aria-hidden className="grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] gap-2 font-semibold">
        <span>Quantité</span>
        <span>Objet</span>
      </div>
      <ul ref={list} className="space-y-2">
        {items.map((item, index) => (
          <li key={index} className="grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] gap-2">
            <input
              inputMode="numeric"
              autoComplete="off"
              aria-label={`Quantité de l’objet ${index + 1}`}
              value={item.quantite}
              onChange={(event) =>
                change(index, { quantite: event.target.value.replace(/\D/g, "").slice(0, 5) })
              }
              className="champ text-center tabular-nums"
            />
            <input
              data-designation
              autoComplete="off"
              maxLength={200}
              aria-label={`Désignation de l’objet ${index + 1}`}
              aria-invalid={(invalid && !item.designation.trim()) || undefined}
              placeholder={index === 0 ? "Téléphone portable noir" : undefined}
              value={item.designation}
              onChange={(event) => change(index, { designation: event.target.value })}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (item.designation.trim()) addAfter(index);
              }}
              className="champ"
            />
            <button
              type="button"
              aria-label={`Retirer l’objet ${index + 1}`}
              onClick={() => {
                const rest = items.filter((_, i) => i !== index);
                onChange(rest.length > 0 ? rest : [{ quantite: "1", designation: "" }]);
                focusRow(Math.max(0, index - 1));
              }}
              className="grid place-items-center text-2xl leading-none hover:bg-encre hover:text-white"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn btn-contour"
        disabled={items.length >= MAX_ITEMS}
        onClick={() => addAfter(items.length - 1)}
      >
        Ajouter un objet
      </button>
    </div>
  );
}
