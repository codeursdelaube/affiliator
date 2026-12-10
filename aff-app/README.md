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
- **Connexion** : par **Google** ou par **code email** (pas de SMS). Le numéro WhatsApp est demandé ensuite sur `/bienvenue`.
  1. *Authentication › URL Configuration* : **Site URL** = l'URL de l'app (`http://localhost:3000` en local), et dans **Redirect URLs** ajouter `http://localhost:3000/auth/callback**` (et l'équivalent du domaine de production).
  2. *Authentication › Sign In / Providers › Google* : activer, coller le **Client ID** et le **Client Secret** créés dans Google Cloud Console (*APIs & Services › Credentials › OAuth client ID*, type « Web application »), avec comme **Authorized redirect URI** l'adresse de rappel affichée par Supabase (`https://<projet>.supabase.co/auth/v1/callback`).
  3. *Authentication › Emails › Templates* : dans **Magic Link** (comptes existants) **et Confirm signup** (premier envoi à une nouvelle adresse), remplacer le contenu pour envoyer le code **et** un lien qui marche sur n'importe quel appareil. Sans le modèle « Confirm signup », un nouvel utilisateur reçoit un email sans code :
     ```html
     <h2>Ton code de connexion</h2>
     <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
     <p>Ou touche ce lien : <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">me connecter</a></p>
     ```
  4. L'envoi d'emails intégré de Supabase est limité (quelques emails par heure, adresses de l'équipe du projet seulement) : en production, configurer un **SMTP** (*Authentication › Emails › SMTP Settings*, ex. Resend, Brevo).

### Comptes de démonstration (seed)

Ces comptes sont liés à des numéros fictifs et servent de **données** (boutiques, produits, affiliés) : on ne s'y connecte pas. Pour tester, se connecter avec son propre compte Google ou email. Numéros : admin `+22890000001`, boutiques `+22890000011` (Akwaba Style) et `+22890000012` (Tech Express), affiliés `+22890000021` à `+22890000023` (codes promo `KOFFI10`, `AWA10`, `JUNIOR10`).

## Scripts

| Script | Rôle |
|---|---|
| `dev` / `build` / `start` | Next.js |
| `lint` / `typecheck` / `format` | Qualité |
| `test` | Tests unitaires Vitest |
| `test:integration` | Commandes, grand livre, recharges et retraits contre la base de dev (faux SasPay, aucun appel réel) |
| `test:e2e` | Tests Playwright (`PW_CHANNEL=msedge` pour utiliser Edge installé) |
| `db:migrate` / `db:migrate:dev` / `db:seed` / `db:studio` | Base de données |

## Déploiement — points d'attention

- **SasPay** : sandbox (`https://sandbox-api.saspay.me`) en développement ; l'hôte de production traite toute requête comme réelle, même avec une clé de test.
- **Versements SasPay** : l'IP du serveur doit être déclarée en liste blanche chez SasPay. Choisir un hébergement avec une **IP de sortie fixe** (ou un proxy sortant dédié) pour les appels de versement.
- Les routes `/api/cron/*` sont protégées par `CRON_SECRET` ; Vercel appelle `/api/cron/daily` chaque nuit (réception auto, validation des commissions, réconciliation SasPay).

### Base de dev (séparée de la production)

La base de production porte le marqueur `databaseRole = production` (posé par `scripts/ops/prepare-live.mts`, qui a aussi retiré les données de démo). Le serveur de dev, `db:seed` et `test:integration` **refusent de tourner dessus**.

1. Supabase : créer un second projet (ex. `affiliator-dev`), même région.
2. `.env.local` : remplacer `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL` par ceux du projet de dev ; clé SasPay **`sk_test_…`** (jamais `sk_live_` en local).
3. `npm run db:migrate` puis `npm run db:seed`.
4. Supabase Auth du projet de dev : activer Google et l'email comme en production, URL de redirection `http://localhost:3000/auth/callback`.

### Avant le lancement

- Faire relire `/conditions` et `/confidentialite` par un juriste (`TODO(juridique)` dans le code).
- Variables SasPay et Brevo de production sur Vercel, puis redéployer.
- IP de sortie fixe pour les versements SasPay (voir ci-dessus).
- Crons horaires (plan Vercel Pro) au lieu de quotidiens.
- Vérifier l'installation PWA sur un vrai téléphone Android (Chrome) et iPhone (Safari, « Sur l'écran d'accueil »).

### Brancher SasPay (recharges et retraits)

1. Tableau de bord SasPay : créer une clé secrète **sandbox** (`sk_test_…`, portée `BOTH`) → variable `SASPAY_SECRET_KEY` (Vercel, marquée *Sensitive*). `SASPAY_API_BASE_URL` reste `https://sandbox-api.saspay.me` tant qu'on teste.
2. Webhooks SasPay : URL `https://affiliator-tg.vercel.app/api/webhooks/saspay`, événements `transaction.success`, `transaction.failed`, `transaction.cancelled`. Copier le secret de signature (affiché une seule fois) → `SASPAY_WEBHOOK_SECRET`.
3. Versements : activer les payouts sur le compte SasPay et déclarer l'IP de sortie du serveur (liste blanche), sinon `403 ip_not_whitelisted` (le retrait échoue proprement et l'argent revient à l'affilié).
4. Sandbox : le dernier chiffre du numéro décide de l'issue (0 succès, 1 échec, 2 solde insuffisant, 9 reste en attente).
5. Production : clé `sk_live_…` **et** `SASPAY_API_BASE_URL=https://api.saspay.me` (l'app refuse de démarrer si la clé et l'hôte ne sont pas du même mode). Les préversions Vercel restent en sandbox.

Le crédit d'une recharge n'est jamais accordé au retour du navigateur : seulement après webhook signé **et** vérification par l'API SasPay (ou réconciliation quotidienne).

### Vérification du numéro de retrait

Trois voies, de la moins chère à la plus pratique :

1. **Validation admin (par défaut, rien à configurer)** : le premier retrait vers un numéro non vérifié passe « En vérification » ; l'admin le valide dans `/admin/retraits` après avoir contacté l'affilié sur WhatsApp. Le numéro devient alors vérifié.
2. **WhatsApp (gratuit)** : l'affilié envoie « AFFILIATOR 123456 » depuis son numéro au numéro WhatsApp d'Affiliator ; les messages reçus ne sont pas facturés par Meta.
3. **SMS Brevo (payant)** : voir plus bas.

#### Brancher WhatsApp (API Cloud de Meta)

Il faut un numéro **réservé à Affiliator**, qui n'est pas déjà utilisé dans l'application WhatsApp (une seconde puce).

1. https://developers.facebook.com → Mes apps → Créer une app → type **Entreprise** → ajouter le produit **WhatsApp**.
2. WhatsApp → Configuration de l'API : ajouter le numéro réservé, le vérifier par le code reçu. Noter l'**identifiant du numéro de téléphone** (`WHATSAPP_PHONE_NUMBER_ID`).
3. Paramètres de l'app → Général : copier la **Clé secrète** (`WHATSAPP_APP_SECRET`).
4. WhatsApp → Configuration → Webhook : URL `https://affiliator-tg.vercel.app/api/webhooks/whatsapp`, jeton de vérification = `WHATSAPP_VERIFY_TOKEN` (déjà sur Vercel). Puis s'abonner au champ **messages**.
5. Facultatif (réponse « numéro vérifié ») : Paramètres de l'entreprise → Utilisateurs système → créer un utilisateur admin, lui assigner l'app, générer un jeton permanent avec `whatsapp_business_messaging` (`WHATSAPP_ACCESS_TOKEN`).
6. Vercel (Production) : `WHATSAPP_APP_SECRET`, `WHATSAPP_BUSINESS_NUMBER` (ex. `+22890000000`), et si l'étape 5 est faite `WHATSAPP_ACCESS_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`. Redéployer : le bouton « Vérifier par WhatsApp » apparaît dans Mes gains.

### SMS de vérification (Brevo)

Avant le premier retrait, l'affilié confirme son numéro par un code SMS. Brevo > SMS : créer une clé API → `BREVO_API_KEY`, expéditeur `BREVO_SMS_SENDER` (11 caractères max, ex. `Affiliator`). Sans clé, en développement le code s'affiche dans le terminal du serveur ; en production l'envoi est refusé.

## Avancement

- [x] Phase 1 — Fondations : projet, thème, env, Prisma + Supabase, migrations, RLS, seed, accueil
- [x] Phase 2 — Authentification et profils
- [x] Phase 3 — Boutique
- [x] Phase 4 — Affilié
- [x] Phase 5 — Liens et commandes
- [x] Phase 6 — Grand livre et commissions
- [x] Phase 7 — SasPay
- [x] Phase 8 — Administration et confiance
- [x] Phase 9 — Finitions
