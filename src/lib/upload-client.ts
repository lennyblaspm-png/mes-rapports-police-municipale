import type { VideoMeta } from "./draft";

/** Erreur dont le message peut être montré tel quel à l'agent. */
export class UploadError extends Error {}

const WORKERS = 3;
const ATTEMPTS = 5;
const LOST = "Connexion perdue pendant l’envoi.";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init).catch((error: unknown) => {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new UploadError(LOST);
  });
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !body) throw new UploadError(body?.error ?? "L’envoi a échoué.");
  return body;
}

/** XMLHttpRequest, car `fetch` ne donne pas la progression d'un envoi. */
function putOnce(
  url: string,
  blob: Blob,
  signal: AbortSignal,
  onProgress: (sent: number) => void,
): Promise<{ status: number; message: string | null }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => {
      let message: string | null = null;
      try {
        message = (JSON.parse(xhr.responseText) as { error?: string }).error ?? null;
      } catch {
        // Réponse vide : c'est le cas normal d'un morceau accepté.
      }
      resolve({ status: xhr.status, message });
    };
    xhr.onerror = () => resolve({ status: 0, message: null });
    xhr.onabort = () => reject(new DOMException("Envoi annulé", "AbortError"));
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    xhr.send(blob);
  });
}

async function putChunk(
  url: string,
  blob: Blob,
  signal: AbortSignal,
  onProgress: (sent: number) => void,
): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    signal.throwIfAborted();
    const { status, message } = await putOnce(url, blob, signal, onProgress);
    if (status >= 200 && status < 300) {
      onProgress(blob.size);
      return;
    }
    onProgress(0);
    const refused = status >= 400 && status < 500 && status !== 408 && status !== 429;
    if (refused) throw new UploadError(message ?? "L’envoi a été refusé.");
    if (attempt === ATTEMPTS) throw new UploadError(LOST);
    await pause(400 * 2 ** attempt);
  }
}

export async function uploadVideo(
  file: File,
  options: { signal: AbortSignal; onProgress: (sent: number) => void },
): Promise<VideoMeta> {
  // Coupe tous les envois en cours si l'agent annule ou si un morceau échoue pour de bon.
  const stop = new AbortController();
  const { signal } = stop;
  options.signal.addEventListener("abort", () => stop.abort(), { once: true });

  const { id, chunkSize } = await call<{ id: string; chunkSize: number }>("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size }),
    signal,
  });

  try {
    const total = Math.ceil(file.size / chunkSize);
    const sent = new Array<number>(total).fill(0);
    const send = (position: number) =>
      putChunk(
        `/api/uploads/${id}/${position}`,
        file.slice(position * chunkSize, (position + 1) * chunkSize),
        signal,
        (bytes) => {
          sent[position] = Math.min(bytes, chunkSize);
          options.onProgress(sent.reduce((sum, value) => sum + value, 0));
        },
      );

    // Le premier morceau part seul : le serveur y vérifie que c'est bien une vidéo.
    await send(0);
    let next = 1;
    await Promise.all(
      Array.from({ length: WORKERS }, async () => {
        while (next < total) await send(next++);
      }),
    );
    return await call<VideoMeta>(`/api/uploads/${id}`, { method: "POST", signal });
  } catch (error) {
    stop.abort();
    void fetch(`/api/uploads/${id}`, { method: "DELETE", keepalive: true }).catch(() => {});
    throw error;
  }
}

export function formatSize(bytes: number): string {
  const megabytes = bytes / 1024 / 1024;
  if (megabytes < 1) return `${Math.max(1, Math.round(bytes / 1024))}\u00a0Ko`;
  if (megabytes < 10) return `${megabytes.toFixed(1).replace(".", ",")}\u00a0Mo`;
  return `${Math.round(megabytes)}\u00a0Mo`;
}
