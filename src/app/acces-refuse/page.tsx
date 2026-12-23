import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { LogoutForm } from "@/components/member/logout-form";
import { discordConfig } from "@/lib/config";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Accès refusé" };

export default async function RefusedPage({
  searchParams,
}: {
  searchParams: Promise<{ verifie?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.hasRole) redirect("/deposer");
  const { verifie } = await searchParams;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-8">
      <header className="py-5">
        <Brand />
      </header>
      <main className="max-w-2xl pt-10">
        <h1 className="titre text-[clamp(3.5rem,11vw,6.5rem)]">Il vous manque le&nbsp;rôle.</h1>
        <p className="mt-6 text-xl leading-snug text-brume">
          Vous êtes connecté avec le compte Discord <strong className="text-white">{user.username}</strong>.
          Demandez le rôle à un responsable du serveur, puis vérifiez à nouveau&nbsp;: pas besoin de
          vous reconnecter.
        </p>
        {verifie && (
          <p className="erreur mt-5" role="status">
            Vérifié à l’instant&nbsp;: le rôle n’est toujours pas là.
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <form action="/api/auth/recheck" method="post">
            <button className="btn btn-blanc">Vérifier à nouveau</button>
          </form>
          <LogoutForm label="Changer de compte" className="btn btn-contour" />
        </div>
        <p className="mt-10 text-brume">
          Rôle demandé&nbsp;: <span className="tabular-nums">{discordConfig.requiredRoleId}</span>
        </p>
      </main>
    </div>
  );
}
