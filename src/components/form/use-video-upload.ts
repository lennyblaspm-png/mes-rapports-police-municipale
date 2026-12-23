"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VideoMeta } from "@/lib/draft";
import { UploadError, formatSize, uploadVideo } from "@/lib/upload-client";

export type VideoState =
  | { phase: "vide" }
  | { phase: "envoi"; fileName: string; size: number; sent: number; preview: string }
  | { phase: "pret"; video: VideoMeta; preview: string }
  | { phase: "erreur"; message: string; file: File | null };

const stored = (video: VideoMeta): VideoState => ({
  phase: "pret",
  video,
  preview: `/api/uploads/${video.id}#t=0.1`,
});

/** L'envoi démarre dès le choix du fichier, pendant que l'agent remplit la suite. */
export function useVideoUpload(initial: VideoMeta | null, maxBytes: number) {
  const [state, setState] = useState<VideoState>(() =>
    initial ? stored(initial) : { phase: "vide" },
  );
  const job = useRef<{ controller: AbortController; done: Promise<VideoMeta> } | null>(null);
  const localUrl = useRef<string | null>(null);
  const sentId = useRef<string | null>(initial?.id ?? null);

  const release = useCallback(() => {
    job.current?.controller.abort();
    job.current = null;
    if (localUrl.current) URL.revokeObjectURL(localUrl.current);
    localUrl.current = null;
  }, []);

  useEffect(() => release, [release]);

  /** Efface du serveur la vidéo écartée. Sans effet si elle est liée à un rapport déposé. */
  const discard = useCallback(() => {
    if (!sentId.current) return;
    void fetch(`/api/uploads/${sentId.current}`, { method: "DELETE", keepalive: true }).catch(
      () => {},
    );
    sentId.current = null;
  }, []);

  const start = useCallback(
    (file: File) => {
      release();
      discard();
      if (file.size > maxBytes) {
        const message = `Vidéo trop lourde (${formatSize(file.size)}). Maximum ${formatSize(maxBytes)}, sinon collez un lien.`;
        setState({ phase: "erreur", message, file: null });
        return;
      }
      const controller = new AbortController();
      const preview = URL.createObjectURL(file);
      localUrl.current = preview;
      setState({ phase: "envoi", fileName: file.name, size: file.size, sent: 0, preview });

      const done = uploadVideo(file, {
        signal: controller.signal,
        onProgress: (sent) =>
          setState((current) => (current.phase === "envoi" ? { ...current, sent } : current)),
      });
      const current = { controller, done };
      job.current = current;
      done.then(
        (video) => {
          if (job.current !== current) return;
          sentId.current = video.id;
          setState({ phase: "pret", video, preview });
        },
        (error: unknown) => {
          if (job.current !== current) return;
          const message = error instanceof UploadError ? error.message : "L’envoi a échoué.";
          setState({ phase: "erreur", message, file });
        },
      );
    },
    [maxBytes, release, discard],
  );

  /** Reprend une vidéo déjà envoyée, si le serveur l'a encore. */
  const restore = useCallback(async (video: VideoMeta) => {
    const response = await fetch(`/api/uploads/${video.id}?info=1`).catch(() => null);
    if (!response?.ok || job.current) return;
    sentId.current = video.id;
    setState(stored(video));
  }, []);

  const clear = useCallback(() => {
    release();
    discard();
    setState({ phase: "vide" });
  }, [release, discard]);

  /** Attend la fin de l'envoi en cours. Rejette si l'envoi échoue. */
  const settled = useCallback(async (): Promise<string | null> => {
    return job.current ? (await job.current.done).id : null;
  }, []);

  return { state, start, restore, clear, settled };
}
