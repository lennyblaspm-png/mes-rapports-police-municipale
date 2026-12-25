# Rapports — Police municipale

Application privée de dépôt et de suivi des rapports de tir, d’intervention et de saisie. Les membres se connectent avec Discord ; le rôle `1489721198073090078` est requis. Tous les membres peuvent consulter et modifier leurs propres rapports. Les rôles `1489721106184016022` et `1489721119312445512` peuvent consulter la vue d’ensemble et les rapports de toute l’unité.

## Variables d’environnement

Copiez `.env.example` vers `.env.local` pour le développement local. En production, ajoutez ces variables dans Vercel, rubrique **Settings → Environment Variables**. Ne mettez jamais les valeurs secrètes dans Git.

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Connexion PostgreSQL (Neon ou autre fournisseur PostgreSQL) |
| `DISCORD_CLIENT_ID` | Identifiant de l’application Discord |
| `DISCORD_CLIENT_SECRET` | Secret Discord, à conserver uniquement côté serveur |
| `DISCORD_REQUIRED_ROLE_ID` | Rôle exigé, `1489721198073090078` |
| `DISCORD_GUILD_ID` | Identifiant du serveur Discord (`1489720986331906068`) |
| `APP_URL` | `https://mes-rapports-police-municipale.vercel.app` |
| `UPLOAD_MAX_MB` | Taille limite d’une vidéo, 500 par défaut |

Le chiffrement des jetons de session est dérivé de `DISCORD_CLIENT_SECRET` ; changez ce secret uniquement après avoir prévu une nouvelle connexion des membres.

## Déploiement Vercel

1. Importez le dépôt GitHub `lennyblaspm-png/mes-rapports-police-municipale` dans Vercel.
2. Créez une base PostgreSQL et copiez sa chaîne de connexion dans `DATABASE_URL`.
3. Configurez les variables du tableau ci-dessus pour **Production**, puis lancez le déploiement.
4. Dans Discord Developer Portal → OAuth2 → Redirects, ajoutez exactement `https://mes-rapports-police-municipale.vercel.app/api/auth/callback`.
5. Redéployez après configuration Discord, puis vérifiez `/api/health` et une connexion avec un membre portant le rôle requis.

Les migrations Drizzle sont appliquées automatiquement au démarrage. Les vidéos sont stockées dans PostgreSQL ; prévoyez un fournisseur avec assez de stockage pour les fichiers envoyés.

## Fonctionnalités

- Formulaires guidés pour rapports de tir, d’intervention et de saisie, avec signature et dépôt de vidéo facultatif pour les tirs.
- Brouillons, consultation, modification avant validation, recherche et suivi du statut.
- Contrôle du rôle Discord à la connexion et revalidation périodique.
- Accès aux rapports de toute l’unité pour les administrateurs Discord et les rôles relecteurs configurés.
- Mode démonstration disponible uniquement hors production.

## Développement

```bash
npm install
npm run dev
```

Les questions sont définies dans `src/lib/reports/kinds.ts` et leur validation dans `src/lib/reports/validate.ts`.
