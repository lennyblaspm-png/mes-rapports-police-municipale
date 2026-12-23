import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <h1 className="titre text-[clamp(3.5rem,11vw,6.5rem)]">Rien à cette adresse.</h1>
      <p className="mt-6 max-w-lg text-xl leading-snug text-brume">
        Le rapport a pu être supprimé, ou il appartient à un autre agent.
      </p>
      <Link href="/rapports" className="btn btn-blanc mt-8">
        Voir mes rapports
      </Link>
    </main>
  );
}
