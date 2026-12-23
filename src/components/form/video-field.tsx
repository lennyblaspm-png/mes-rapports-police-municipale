"use client";

import { useState } from "react";
import { formatSize } from "@/lib/upload-client";
import type { VideoState } from "./use-video-upload";

export function VideoField({
  state,
  onPick,
  onClear,
  maxBytes,
  link,
  linkInvalid,
  onLink,
}: {
  state: VideoState;
  onPick: (file: File) => void;
  onClear: () => void;
  maxBytes: number;
  link: string;
  linkInvalid: boolean;
  onLink: (value: string) => void;
}) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="space-y-4">
      {(state.phase === "vide" || state.phase === "erreur") && (
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file) onPick(file);
          }}
          className={`relative flex cursor-pointer flex-wrap items-center gap-x-5 gap-y-3 border-2 border-dashed border-encre p-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-stylo ${
            dragging ? "bg-white" : "bg-white/45 hover:bg-white/75"
          }`}
        >
          <input
            type="file"
            accept="video/*,.mkv,.avi,.mov"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onPick(file);
            }}
          />
          <span className="btn btn-encre">Envoyer une vidéo</span>
          <span className="leading-snug">
            {dragging ? "Lâchez la vidéo ici." : "Ou glissez le fichier ici."}
            <br />
            MP4, MOV, WebM, MKV ou AVI, {formatSize(maxBytes)} maximum.
          </span>
        </label>
      )}

      {state.phase === "erreur" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="alert">
          <p className="erreur mt-0!">{state.message}</p>
          {state.file && (
            <button type="button" className="lien" onClick={() => state.file && onPick(state.file)}>
              Réessayer
            </button>
          )}
          <button type="button" className="lien" onClick={onClear}>
            Continuer sans vidéo
          </button>
        </div>
      )}

      {(state.phase === "envoi" || state.phase === "pret") && (
        <div className="flex flex-col gap-4 border-2 border-encre bg-white p-3 sm:flex-row sm:items-center">
          <video
            key={state.preview}
            src={state.preview}
            controls
            muted
            playsInline
            preload="metadata"
            className="aspect-video w-full bg-encre sm:w-56"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="truncate font-bold text-stylo">
              {state.phase === "envoi" ? state.fileName : state.video.fileName}
            </p>
            {state.phase === "envoi" ? (
              <>
                <progress
                  className="avancement"
                  max={state.size}
                  value={state.sent}
                  aria-label="Envoi de la vidéo"
                />
                <p className="leading-snug tabular-nums">
                  {formatSize(state.sent)} sur {formatSize(state.size)}. Continuez à remplir le
                  rapport pendant l’envoi.
                </p>
              </>
            ) : (
              <p>Vidéo envoyée, {formatSize(state.video.size)}.</p>
            )}
            <button type="button" className="lien" onClick={onClear}>
              {state.phase === "envoi" ? "Annuler l’envoi" : "Retirer la vidéo"}
            </button>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="video-lien" className="etiquette">
          Ou collez un lien
        </label>
        <input
          id="video-lien"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
          value={link}
          aria-invalid={linkInvalid || undefined}
          onChange={(event) => onLink(event.target.value)}
          className="champ"
        />
      </div>
    </div>
  );
}
