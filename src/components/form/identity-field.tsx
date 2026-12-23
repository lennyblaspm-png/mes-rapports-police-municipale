"use client";

import { useState } from "react";
import { GRADES } from "@/lib/reports/kinds";
import type { FieldErrors, FormValues } from "@/lib/reports/validate";
import { Choice } from "./controls";

const OTHER = "__autre";

/** Au deuxième rapport, l'identité est déjà là : il ne reste qu'à la confirmer. */
export function IdentityField({
  values,
  errors,
  known,
  update,
}: {
  values: FormValues;
  errors: FieldErrors;
  known: boolean;
  update: (patch: Partial<FormValues>) => void;
}) {
  const [editing, setEditing] = useState(!known);
  const [custom, setCustom] = useState(values.grade !== "" && !GRADES.includes(values.grade));
  const open = editing || Boolean(errors.nom || errors.rio || errors.grade);

  return (
    <div className="space-y-3">
      {open ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="nom" className="etiquette">
              Nom et prénom
            </label>
            <input
              id="nom"
              autoComplete="name"
              maxLength={80}
              value={values.nom}
              aria-invalid={Boolean(errors.nom) || undefined}
              aria-describedby={errors.nom ? "e-nom" : undefined}
              onChange={(event) => update({ nom: event.target.value })}
              className="champ"
            />
            <FieldMessage id="e-nom" message={errors.nom} />
          </div>
          <div>
            <label htmlFor="rio" className="etiquette">
              RIO
            </label>
            <input
              id="rio"
              inputMode="numeric"
              autoComplete="off"
              maxLength={16}
              value={values.rio}
              aria-invalid={Boolean(errors.rio) || undefined}
              aria-describedby={errors.rio ? "e-rio" : undefined}
              onChange={(event) => update({ rio: event.target.value })}
              className="champ tabular-nums"
            />
            <FieldMessage id="e-rio" message={errors.rio} />
          </div>
          <div>
            <label htmlFor="grade" className="etiquette">
              Grade
            </label>
            <select
              id="grade"
              value={custom ? OTHER : values.grade}
              aria-invalid={(Boolean(errors.grade) && !custom) || undefined}
              aria-describedby={errors.grade ? "e-grade" : undefined}
              onChange={(event) => {
                const other = event.target.value === OTHER;
                setCustom(other);
                update({ grade: other ? "" : event.target.value });
              }}
              className="champ"
            >
              <option value="">Choisir</option>
              {GRADES.map((grade) => (
                <option key={grade}>{grade}</option>
              ))}
              <option value={OTHER}>Autre grade…</option>
            </select>
            {custom && (
              <input
                aria-label="Votre grade"
                placeholder="Votre grade"
                maxLength={60}
                value={values.grade}
                aria-invalid={Boolean(errors.grade) || undefined}
                onChange={(event) => update({ grade: event.target.value })}
                className="champ mt-2"
              />
            )}
            <FieldMessage id="e-grade" message={errors.grade} />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-2 border-encre bg-white px-4 py-2.5">
          <p className="text-lg leading-snug font-medium text-stylo">
            <strong>{values.nom}</strong>
            <br />
            RIO {values.rio}, {values.grade}
          </p>
          <button type="button" className="lien py-2" onClick={() => setEditing(true)}>
            Modifier
          </button>
        </div>
      )}

      <Choice
        type="checkbox"
        name="confirme"
        checked={values.confirme}
        invalid={Boolean(errors.confirme)}
        onChange={(confirme) => update({ confirme })}
      >
        Je confirme mon identité, mon RIO et mon grade.
      </Choice>
      <FieldMessage id="e-confirme" message={errors.confirme} />
    </div>
  );
}

function FieldMessage({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="erreur">
      {message}
    </p>
  ) : null;
}
