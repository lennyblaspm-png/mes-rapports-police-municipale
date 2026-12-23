"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <h1 className="titre text-[clamp(3.5rem,11vw,6.5rem)]">La page n’a pas pu s’ouvrir.</h1>
      <p className="mt-6 max-w-lg text-xl leading-snug text-brume">
        Un rapport en cours de saisie n’est pas perdu&nbsp;: il est gardé sur cet appareil.
      </p>
      <button type="button" onClick={reset} className="btn btn-blanc mt-8">
        Réessayer
      </button>
    </main>
  );
}
