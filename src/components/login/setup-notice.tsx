import { RedirectAddress } from "./redirect-address";

/** Affiché tant que l'application Discord n'est pas configurée. */
export function SetupNotice({ origin, roleId }: { origin: string; roleId: string }) {
  return (
    <section id="brancher" className="notice scroll-mt-4 px-5 py-8 sm:px-10 sm:py-10">
      <h2 className="titre text-[clamp(2.5rem,6vw,3.75rem)]">Brancher la connexion Discord</h2>
      <ol className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-3">
        <li>
          <h3 className="text-xl font-bold">1. Créez l’application</h3>
          <p className="mt-2">
            Sur{" "}
            <a
              className="lien"
              href="https://discord.com/developers/applications"
              target="_blank"
              rel="noreferrer"
            >
              discord.com/developers
            </a>
            , créez une application puis ouvrez son onglet OAuth2.
          </p>
        </li>
        <li>
          <h3 className="text-xl font-bold">2. Déclarez cette adresse</h3>
          <p className="mt-2">
            Collez-la dans «&nbsp;Redirects&nbsp;». Si le site change d’adresse, ajoutez aussi la
            nouvelle.
          </p>
          <RedirectAddress serverOrigin={origin} />
        </li>
        <li>
          <h3 className="text-xl font-bold">3. Renseignez les deux clés</h3>
          <p className="mt-2">
            Copiez Client ID et Client Secret dans les variables d’environnement{" "}
            <strong>DISCORD_CLIENT_ID</strong> et <strong>DISCORD_CLIENT_SECRET</strong>, puis
            redémarrez le site.
          </p>
        </li>
      </ol>
      <p className="mt-8 max-w-prose border-t-2 border-encre pt-5">
        Seuls les membres qui ont le rôle <strong>{roleId}</strong> pourront entrer. Les
        administrateurs du serveur Discord relisent les rapports de toute l’unité.
      </p>
    </section>
  );
}
