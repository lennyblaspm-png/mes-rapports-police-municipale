"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Status } from "@/lib/reports/types";

type Panel = "correction" | "suppression" | null;

export function ReportActions({
  id,
  status,
  version,
  canEdit,
  canReview,
  canDelete,
}: {
  id: string;
  status: Status;
  version: string;
  canEdit: boolean;
  canReview: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(method: "PATCH" | "DELETE", body?: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify({ ...body, version }) : undefined,
      });
      if (!response.ok) {
        const reply = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(reply?.error ?? "L’action n’a pas abouti. Réessayez.");
        return;
      }
      setPanel(null);
      setNote("");
      if (method === "DELETE") router.push("/rapports");
      router.refresh();
    } catch {
      setError("Connexion perdue. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {canReview && status === "depose" && panel !== "correction" && (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => send("PATCH", { action: "valider" })}
            className="btn btn-encre w-full"
          >
            Valider
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setPanel("correction")}
            className="btn btn-contour w-full"
          >
            Renvoyer à l’agent
          </button>
        </>
      )}

      {panel === "correction" && (
        <div className="space-y-2">
          <label htmlFor="note" className="etiquette">
            Que faut-il corriger&nbsp;?
          </label>
          <textarea
            id="note"
            autoFocus
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="champ min-h-28!"
          />
          <button
            type="button"
            disabled={busy || !note.trim()}
            onClick={() => send("PATCH", { action: "renvoyer", note })}
            className="btn btn-encre w-full"
          >
            Renvoyer à l’agent
          </button>
          <button type="button" className="lien" onClick={() => setPanel(null)}>
            Annuler
          </button>
        </div>
      )}

      {canReview && status === "valide" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => send("PATCH", { action: "rouvrir" })}
          className="btn btn-contour w-full"
        >
          Annuler la validation
        </button>
      )}

      {canEdit && (
        <Link
          href={`/rapports/${id}/modifier`}
          className={`btn w-full ${status === "a_corriger" ? "btn-encre" : "btn-contour"}`}
        >
          {status === "a_corriger" ? "Corriger le rapport" : "Modifier"}
        </Link>
      )}

      <button type="button" onClick={() => window.print()} className="btn btn-contour w-full">
        Imprimer ou PDF
      </button>

      {canDelete &&
        (panel === "suppression" ? (
          <div className="space-y-2 bg-white p-3">
            <p className="leading-snug font-semibold">Supprimer ce rapport pour de bon&nbsp;?</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => send("DELETE")}
              className="btn w-full bg-rouge text-white"
            >
              Supprimer
            </button>
            <button type="button" className="lien" onClick={() => setPanel(null)}>
              Garder le rapport
            </button>
          </div>
        ) : (
          <button type="button" className="lien" onClick={() => setPanel("suppression")}>
            Supprimer
          </button>
        ))}

      {error && (
        <p className="erreur" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
