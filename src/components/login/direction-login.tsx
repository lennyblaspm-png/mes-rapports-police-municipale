export function DirectionLogin({
  next,
  error,
}: {
  next: string | null;
  error?: string;
}) {
  return (
    <form action="/api/auth/direction" method="post" className="mt-8 max-w-sm space-y-3">
      {next && <input type="hidden" name="suite" value={next} />}
      <p className="text-sm font-bold uppercase tracking-[.12em] text-brume">
        Consultation des rapports
      </p>
      <div>
        <label htmlFor="direction-email" className="mb-1 block text-sm font-bold">
          Identifiant
        </label>
        <input
          id="direction-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="w-full rounded border border-reglure bg-nuit-clair px-3 py-2 text-white placeholder:text-brume focus:outline-none focus:ring-2 focus:ring-stylo"
          placeholder="direction.pm@paris93.off"
        />
      </div>
      <div>
        <label htmlFor="direction-password" className="mb-1 block text-sm font-bold">
          Mot de passe
        </label>
        <input
          id="direction-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="w-full rounded border border-reglure bg-nuit-clair px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-stylo"
        />
      </div>
      {error && (
        <p className="erreur" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-blanc">
        Se connecter
      </button>
    </form>
  );
}
