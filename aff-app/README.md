# Affiliator

Plateforme d'affiliation par WhatsApp : les boutiques publient leurs produits, les affiliés les partagent avec un lien unique et touchent une commission sur chaque vente confirmée, payée en mobile money via SasPay.

PWA Next.js 16 · TypeScript · Tailwind + daisyUI · Supabase (Postgres, Auth, Storage) · Prisma 7.

## Démarrer

Prérequis : Node.js ≥ 20.19, un projet Supabase.

```bash
cd aff-app
npm install                  # génère aussi le client Prisma
cp .env.example .env.local   # puis compléter les valeurs
npm run db:migrate           # applique les migrations (DIRECT_URL)
npm run db:seed              # données de démonstration
npm run dev                  # http://localhost:3000
```

L'application **refuse de démarrer** si une variable obligatoire manque ou si SasPay pointe vers la production hors environnement de production.

### Supabase

- `DATABASE_URL` : pooler en **mode transaction** (port 6543, suffixe `?pgbouncer=true`), utilisé par l'application.
- `DIRECT_URL` : connexion directe ou pooler en **mode session** (port 5432), utilisé par les migrations et le seed.
- Si le mot de passe contient des caractères spéciaux, les encoder dans l'URL (`@` → `%40`).
- Clés au nouveau format : `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) et `SUPABASE_SECRET_KEY` (`sb_secret_…`), **utilisées uniquement côté serveur**.
- La migration `security_rls_triggers` active RLS sur toutes les tables (aucun accès via l'API REST publique), rend le grand livre immuable, crée le profil à l'inscription et les buckets `product-images` / `shop-logos`.
- **Connexion par SMS** : dans Supabase › Authentication › Sign In / Providers › **Phone**, activer le fournisseur et renseigner un fournisseur SMS (Twilio, MessageBird, Vonage…).
  Pour tester sans envoyer de SMS : *Test Phone Numbers and OTPs*, par exemple `22890000021=123456` (sans `+`).

### Comptes de démonstration (seed)

Numéros fictifs : admin `+22890000001`, boutiques `+22890000011` (Akwaba Style) et `+22890000012` (Tech Express), affiliés `+22890000021` à `+22890000023` (codes promo `KOFFI10`, `AWA10`, `JUNIOR10`).

## Scripts

| Script | Rôle |
|---|---|
| `dev` / `build` / `start` | Next.js |
| `lint` / `typecheck` / `format` | Qualité |
| `test` | Tests unitaires Vitest |
| `test:e2e` | Tests Playwright (`PW_CHANNEL=msedge` pour utiliser Edge installé) |
| `db:migrate` / `db:migrate:dev` / `db:seed` / `db:studio` | Base de données |

## Déploiement — points d'attention

- **SasPay** : sandbox (`https://sandbox-api.saspay.me`) en développement ; l'hôte de production traite toute requête comme réelle, même avec une clé de test.
- **Versements SasPay** : l'IP du serveur doit être déclarée en liste blanche chez SasPay. Choisir un hébergement avec une **IP de sortie fixe** (ou un proxy sortant dédié) pour les appels de versement.
- Les routes `/api/cron/*` sont protégées par `CRON_SECRET`.

## Avancement

- [x] Phase 1 — Fondations : projet, thème, env, Prisma + Supabase, migrations, RLS, seed, accueil
- [x] Phase 2 — Authentification et profils
- [x] Phase 3 — Boutique
- [ ] Phase 4 — Affilié
- [ ] Phase 5 — Liens et commandes
- [ ] Phase 6 — Grand livre et commissions
- [ ] Phase 7 — SasPay
- [ ] Phase 8 — Administration et confiance
- [ ] Phase 9 — Finitions
