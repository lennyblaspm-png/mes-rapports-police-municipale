"use client";

import { useRef, useState, type PointerEvent } from "react";
import { SignatureImage, strokePath } from "@/components/signature-image";
import type { Signature } from "@/lib/reports/types";
import { SIGNATURE_BOX } from "@/lib/reports/validate";

const { width: W, height: H } = SIGNATURE_BOX;

export function SignatureField({
  value,
  name,
  invalid,
  onChange,
}: {
  value: Signature | null;
  /** Nom saisi en question 1, repris pour la signature au clavier. */
  name: string;
  invalid: boolean;
  onChange: (value: Signature | null) => void;
}) {
  const [typing, setTyping] = useState(value?.mode === "texte");
  const [live, setLive] = useState<number[]>([]);
  const points = useRef<number[]>([]);
  const strokes = value?.mode === "trace" ? value.traits : [];
  const empty = strokes.length === 0 && live.length === 0;

  function record(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const native = event.nativeEvent;
    const moves = native.getCoalescedEvents?.() ?? [];
    for (const move of moves.length > 0 ? moves : [native]) {
      const x = Math.round(((move.clientX - box.left) / box.width) * W * 10) / 10;
      const y = Math.round(((move.clientY - box.top) / box.height) * H * 10) / 10;
      const [lastX, lastY] = points.current.slice(-2);
      if (lastX !== undefined && Math.hypot(x - lastX, y - lastY) < 1.5) continue;
      points.current.push(x, y);
    }
    setLive([...points.current]);
  }

  function finish() {
    if (points.current.length >= 4) {
      onChange({ mode: "trace", traits: [...strokes, points.current] });
    }
    points.current = [];
    setLive([]);
  }

  return (
    <div className="space-y-3">
      {typing ? (
        <>
          <label htmlFor="signature-texte" className="etiquette">
            Votre nom vaut signature
          </label>
          <input
            id="signature-texte"
            autoComplete="off"
            maxLength={80}
            value={value?.mode === "texte" ? value.texte : ""}
            aria-invalid={invalid || undefined}
            onChange={(event) => onChange({ mode: "texte", texte: event.target.value })}
            className="champ"
          />
          {value?.mode === "texte" && value.texte.trim() && (
            <div className="overflow-hidden bg-white">
              <SignatureImage signature={value} name={value.texte} />
            </div>
          )}
        </>
      ) : (
        <div
          className={`relative max-w-xl border-2 bg-white ${invalid ? "border-rouge" : "border-encre"}`}
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="Zone de signature, au doigt, au stylet ou à la souris"
            className="block w-full cursor-crosshair touch-none select-none"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              points.current = [];
              record(event);
            }}
            onPointerMove={(event) => {
              if (points.current.length > 0) record(event);
            }}
            onPointerUp={finish}
            onPointerCancel={finish}
          >
            <path d="M44 168H556" stroke="#141b36" strokeWidth={2} strokeDasharray="2 7" />
            {[...strokes, live].map((stroke, index) => (
              <path
                key={index}
                d={strokePath(stroke)}
                fill="none"
                stroke="#1b35c0"
                strokeWidth={3.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </svg>
          {empty && (
            <p className="pointer-events-none absolute inset-x-0 top-[34%] text-center text-encre-douce">
              Signez ici, au doigt ou à la souris
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-1">
        {!typing && (
          <button
            type="button"
            className="lien py-1 disabled:opacity-50"
            disabled={empty}
            onClick={() => onChange(null)}
          >
            Effacer
          </button>
        )}
        <button
          type="button"
          className="lien py-1"
          onClick={() => {
            onChange(typing || !name.trim() ? null : { mode: "texte", texte: name.trim() });
            setTyping(!typing);
          }}
        >
          {typing ? "Dessiner ma signature" : "Signer au clavier"}
        </button>
      </div>
    </div>
  );
}
