import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { DiscordLogin } from "@/components/login/discord-login";
import { RedirectAddress } from "@/components/login/redirect-address";
import { SetupNotice } from "@/components/login/setup-notice";
import { SheetStack } from "@/components/login/sheet-stack";
import { discordConfig, discordReady } from "@/lib/config";
import { publicOrigin, safePath } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";

const ERRORS: Record<string, string> = {
  annule: "Connexion annulée. Vous pouvez réessayer quand vous voulez.",
  expire: "La connexion a expiré. Recommencez.",
  identifiants:
    "Discord refuse les identifiants de l’application. Vérifiez DISCORD_CLIENT_ID et DISCORD_CLIENT_SECRET.",
  discord: "Discord ne répond pas correctement. Réessayez dans un instant.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ suite?: string; erreur?: string }>;
}) {
  const { suite, erreur } = await searchParams;
  const next = safePath(suite);
  const user = await getCurrentUser();
  if (user) redirect(user.hasRole ? (next ?? "/deposer") : "/acces-refuse");

  const error = erreur ? ERRORS[erreur] : undefined;
  const origin = publicOrigin(await headers());

  return (
    <div className="mx-auto max-w-6xl overflow-x-clip px-4 pb-16 sm:px-8">
      <header className="py-5">
        <Brand />
      </header>

      <main>
        <section className="grid items-center gap-x-10 gap-y-12 pt-6 pb-14 lg:grid-cols-[minmax(0,1fr)_33rem] lg:pt-10 lg:pb-20">
          <div>
            <h1 className="titre text-[clamp(4rem,13vw,8rem)]">Un rapport à&nbsp;déposer&nbsp;?</h1>
            <p className="mt-6 max-w-md text-xl leading-snug text-brume">
              {next && !error
                ? "Connectez-vous pour ouvrir la page demandée."
                : "Connectez-vous avec le compte Discord qui porte le rôle de l’unité."}
            </p>
            {error && (
              <p className="erreur mt-5" role="alert">
                {error}
              </p>
            )}

            <div className="mt-8">
              <DiscordLogin ready={discordReady} next={next} />
            </div>

            {discordReady && (
              <details open className="mt-6 max-w-md">
                <summary className="lien w-fit list-none">
                  Discord affiche «&nbsp;redirect_uri&nbsp;» invalide&nbsp;?
                </summary>
                <div className="notice mt-3 p-4">
                  <p>
                    L’adresse du site n’est pas encore déclarée. Un responsable doit ajouter celle-ci
                    dans l’application Discord, onglet OAuth2, rubrique Redirects.
                  </p>
                  <RedirectAddress serverOrigin={origin} />
                </div>
              </details>
            )}

            {!discordReady && (
              <form action="/api/auth/demo" method="post" className="mt-10">
                {next && <input type="hidden" name="suite" value={next} />}
                <p className="mb-3 max-w-md">
                  En attendant, visitez le site avec des rapports fictifs&nbsp;:
                </p>
                <div className="flex flex-wrap gap-3">
                  <button name="role" value="agent" className="btn btn-blanc">
                    Entrer comme agent
                  </button>
                  <button name="role" value="chef" className="btn btn-contour">
                    Entrer comme responsable
                  </button>
                </div>
              </form>
            )}
          </div>
          <SheetStack />
        </section>

        {!discordReady && (
          <SetupNotice origin={origin} roleId={discordConfig.requiredRoleId} />
        )}
      </main>
    </div>
  );
}
