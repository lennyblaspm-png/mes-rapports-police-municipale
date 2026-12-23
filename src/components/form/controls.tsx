"use client";

import type { ReactNode } from "react";
import { Cross } from "@/components/sheet";
import { dateToParisInput } from "@/lib/dates";
import { LAWS } from "@/lib/reports/laws";
import type { QuestionId } from "@/lib/reports/kinds";
import type { YesNo } from "@/lib/reports/validate";

export function Choice({
  type,
  name,
  checked,
  invalid,
  onChange,
  children,
}: {
  type: "checkbox" | "radio";
  name: string;
  checked: boolean;
  invalid?: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="choix" data-invalid={invalid}>
      <input
        type={type}
        name={name}
        checked={checked}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <Cross on={checked} />
      <span>{children}</span>
    </label>
  );
}

export function YesNoField({
  name,
  value,
  invalid,
  onChange,
}: {
  name: string;
  value: YesNo;
  invalid: boolean;
  onChange: (value: YesNo) => void;
}) {
  return (
    <div className="grid max-w-sm grid-cols-2 gap-3">
      {(["oui", "non"] as const).map((option) => (
        <Choice
          key={option}
          type="radio"
          name={name}
          checked={value === option}
          invalid={invalid}
          onChange={() => onChange(option)}
        >
          {option === "oui" ? "OUI" : "NON"}
        </Choice>
      ))}
    </div>
  );
}

export function CountField({
  value,
  invalid,
  onChange,
}: {
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  const count = Number(value) || 0;
  const step = "grid w-14 place-items-center text-3xl leading-none hover:bg-encre hover:text-white";
  return (
    <div className="flex w-fit border-2 border-encre bg-white">
      <button
        type="button"
        className={step}
        aria-label="Une balle de moins"
        onClick={() => onChange(String(Math.max(0, count - 1)))}
      >
        −
      </button>
      <input
        inputMode="numeric"
        autoComplete="off"
        aria-labelledby="t-balles"
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 3))}
        className="titre h-14 w-24 border-x-2 border-encre text-center text-4xl text-stylo"
      />
      <button
        type="button"
        className={step}
        aria-label="Une balle de plus"
        onClick={() => onChange(String(Math.min(999, count + 1)))}
      >
        +
      </button>
    </div>
  );
}

export function LongTextField({
  id,
  value,
  invalid,
  placeholder,
  onChange,
}: {
  id: QuestionId;
  value: string;
  invalid: boolean;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <textarea
      aria-labelledby={`t-${id}`}
      aria-invalid={invalid || undefined}
      value={value}
      maxLength={10_000}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="champ"
    />
  );
}

export function DateField({
  value,
  invalid,
  onChange,
}: {
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <input
        type="datetime-local"
        aria-labelledby="t-date"
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="champ w-full sm:w-72"
      />
      <button
        type="button"
        className="btn btn-contour"
        onClick={() => onChange(dateToParisInput(new Date()))}
      >
        Maintenant
      </button>
    </div>
  );
}

export function LawReminder({ id }: { id: keyof typeof LAWS }) {
  const law = LAWS[id];
  return (
    <details className="mt-3">
      <summary className="lien w-fit list-none">{law.toggle}</summary>
      <div className="mt-3 max-w-prose space-y-2 bg-white p-4 text-base">
        <p className="font-bold">{law.title}</p>
        {law.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 24)}>{paragraph}</p>
        ))}
      </div>
    </details>
  );
}
