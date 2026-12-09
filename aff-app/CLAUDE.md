@AGENTS.md

# Affiliator — plateforme d'affiliation par WhatsApp

Des **boutiques** publient des produits et un programme d'affiliation ; des **affiliés** (jeunes) les partagent sur WhatsApp avec un **lien unique** ; une vente confirmée rapporte une **commission** prélevée sur le **portefeuille prépayé** de la boutique, retirable vers **mobile money** via **SasPay**. Le prix des produits ne passe PAS par l'app (le client paie la boutique) : seules les commissions y passent.

Interface en **français**, mobile d'abord (360 px), PWA. Cahier des charges complet : `PROMPT_CLAUDE_CODE.md` (fourni par le porteur du projet, hors dépôt). Avancement par phases (1 → 9), un commit par phase.

## Design

**`DESIGN.md` fait foi pour l'apparence** (tokens, typo, composants, pages). Maquettes : canevas https://claude.ai/artifact/51M6SCsoSmwNdhzfPMYKre — reproduire fidèlement les écrans marqués ✅.
- Vert foncé `#075E54` = action principale ; vert WhatsApp `#25D366` = ce qui ouvre WhatsApp (jamais en texte, jamais de texte blanc dessus) ; **jaune foncé `#C8960C` = uniquement l'argent de l'affilié** ; rouge = erreurs/annulation/litige.
- Pas de dégradés, pas d'ombres, pas d'emoji. Tokens Tailwind : `bg`, `surface`, `line`, `line-strong`, `text`, `text-2`, `muted`, `wa*`, `green-*`, `gold*`, `danger*` (voir `globals.css`).
- Composants dans `src/components/ui/` (`Button`/`ButtonLink` : primary, whatsapp, money, ink, outline, ghost, danger-outline).
- Tutoiement côté affilié et client. Domaine public affiché : `APP_DOMAIN` = `affiliator-tg.vercel.app` (provisoire, avant `affiliator-tg.com`) (`src/config/settings.ts`).

## Stack

Next.js 16 (App Router, `cacheComponents` activé, `proxy.ts` remplace `middleware.ts`) · TypeScript strict · Tailwind 4 + daisyUI 5 (thème clair `affiliator` dans `src/app/globals.css`, pas de thème sombre au MVP) · Bricolage Grotesque (titres) + Inter (texte) via `next/font` · lucide-react · motion (`motion/react`, respecte reduced-motion) · Supabase (Postgres, Auth Google + code email, Storage) · Prisma 7 (`prisma.config.ts`, client généré dans `src/generated/prisma`, adaptateur `@prisma/adapter-pg`) · zod 4 · react-hook-form · nanoid · date-fns (fr) · Vitest · Playwright.

Avec `cacheComponents`, toute lecture de cookies/session/base doit être sous `<Suspense>` ou dans un composant `use cache` : lire `node_modules/next/dist/docs/` en cas de doute.

## Commandes (dans `aff-app/`)

```bash
npm run dev            # serveur de dev (valide l'env au démarrage)
npm run build          # build de production
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm run test           # Vitest via scripts/vitest.mjs (corrige le « c:\ » minuscule sous Windows)
npm run test:integration # commandes + grand livre contre la base de DATABASE_URL (dev uniquement : crée des commandes de test)
npm run test:e2e       # Playwright (PW_CHANNEL=msedge pour utiliser Edge sous Windows)
npm run db:migrate     # prisma migrate deploy (URL DIRECT_URL)
npm run db:seed        # seed idempotent : 1 admin, 2 boutiques, 9 produits, 3 affiliés
npm run db:studio
```

En fin de phase : `lint`, `typecheck`, `test` doivent passer, puis commit `feat: …`.

## Organisation

- `src/app` — routes ; groupes prévus `(public)`, `(client)`, `(shop)`, `(affiliate)`, `(admin)`.
- `src/server/` — code serveur uniquement (`import "server-only"`) : `db.ts` (Prisma), `ledger/` (grand livre), `saspay/` (client SasPay).
- `src/lib/` — `env.ts` (validation zod, serveur), `format.ts` (FCFA, dates), `codes.ts` (nanoid), `supabase/`, `i18n/fr.ts` (TOUS les textes d'interface).
- `src/config/settings.ts` — valeurs par défaut des paramètres, catégories.
- `src/content/demo.ts` — données de démo (seed + vitrine statique).
- `prisma/migrations/` — `init` (généré) + `security_rls_triggers` (écrit à la main : RLS, immutabilité du grand livre, trigger Profile, buckets, paramètres).

## Authentification (phase 2)

- Connexion par **Google** (`googleSignInAction`) ou **code email** (`sendEmailCodeAction` / `verifyEmailCodeAction`) sur `/connexion`, limitée en débit (`src/server/rate-limit.ts`). Retour Google et lien email : `src/app/auth/callback/route.ts` (`?code=` PKCE ou `?token_hash=&type=email`). Logique commune d'après-connexion : `src/server/sign-in.ts` (`landingAfterSignIn`). Pas de SMS (fournisseur non choisi).
- Le **numéro WhatsApp** (`Profile.phone`, E.164, unique, nullable) est saisi sur `/bienvenue` et fait partie du profil complet ; **non vérifié** (`phoneVerifiedAt` null) tant qu'il n'a pas été confirmé par code : **vérification obligatoire avant le premier retrait (phase 7)**. Changer de numéro remet `phoneVerifiedAt` à null.
- Numéros en E.164 (`src/lib/phone.ts`), pays par défaut `DEFAULT_COUNTRY` = TG (TODO à confirmer).
- `src/proxy.ts` rafraîchit la session et renvoie vers `/connexion` ; **le rôle est toujours revérifié côté serveur** via `src/server/auth.ts` (`requireSession`, `requireProfile`, `requireRole`) dans chaque page et action.
- `getAuthUserId` appelle `await io()` avant de lire la session (heure courante interdite au prérendu avec cacheComponents).
- Profil incomplet ⇒ `/bienvenue` (rôles boutique/affilié, nom, numéro WhatsApp, ville, date de naissance pour les affiliés, charte). `completeProfile` crée les comptes du grand livre et le code promo.
- Espaces : `(affiliate)/affilie`, `(shop)/boutique`, `(admin)/admin`, gabarit commun `src/components/nav/AreaShell.tsx` (contenu rendu sous `<Suspense>` après `requireRole`).

## Espace affilié (phase 4)

- Catalogue `/affilie/catalogue` (recherche, catégories, tri « meilleure commission ») : `shareableProductWhere` dans `src/server/affiliate/queries.ts` — produit visible + dans le programme, boutique active (pas la sienne) **avec solde disponible > 0**, programme actif, affilié non exclu.
- Rejoindre (`joinProgramAction`) : programme ouvert ⇒ `ACCEPTED` + lien créé ; sur approbation ⇒ `PENDING`. Une adhésion existante n'est jamais modifiée par l'affilié.
- Kit `/affilie/catalogue/[productId]` : lien court créé au besoin (`ensureAffiliateLink`, idempotent), code promo, texte (`shareMessage`), photos (partage natif), visuel 9:16 dessiné en canvas, bouton `wa.me`.
- Règles pures testées : `src/lib/affiliate.ts`. Libellés de statut : `t.status`, pastilles `src/components/ui/StatusBadge.tsx`.

## Liens et commandes (phase 5)

- `/p/[code]` (`src/app/p/[code]/route.ts`) : redirection 302, cookie `aff` posé hors robots, clic enregistré après la réponse (`after`), dédoublonné par empreinte/24 h et limité en débit.
- Page produit : badge « Recommandé par » + code promo prérempli si le cookie désigne un affilié éligible (`recommendingAffiliate`) ; formulaire `createOrderAction` (zod, E.164, limite par empreinte et `maxOrdersPerCustomerPerDay`).
- Service `src/server/orders/service.ts` : `createOrder` (attribution promo > cookie, éligibilité, auto-achat, commission figée `ESTIMATED`), `applyShopAction` (confirm ⇒ `lockCommission`, cancel ⇒ `releaseCommission` ; transitions conditionnelles `updateMany … where status`), `markReceived` (MATURING, `maturesAt = now + validationDays` ; sans commission ⇒ VALIDATED), `reportProblem` (DISPUTED, commission FROZEN, `Dispute.openedById` null = client).
- Pages client sans compte protégées par le jeton `confirmToken` (`?t=`, comparaison à temps constant, `noindex`, `no-referrer`) : `/commande/[numero]`, `/commande/[numero]/confirmer`.
- Boutique : `/boutique/commandes` (filtres + recherche), `/boutique/commandes/[id]` (client, commission bloquée, suivi, lien de confirmation à envoyer).
- Grand livre : `src/server/ledger/index.ts` (`postTransaction`, `lockCommission`, `releaseCommission`, `validateCommission`, `MONEY_TX`) ; règles pures `src/lib/ledger-rules.ts`.

## Grand livre et crons (phase 6)

- Crons (`vercel.json`, **quotidiens** : le plan Vercel gratuit refuse plus fréquent ; passer en horaire sur un plan Pro) : `/api/cron/auto-receive` (livrées depuis `autoReceiveHours` ⇒ reçues) et `/api/cron/mature-commissions` (MATURING échues ⇒ VALIDATED / AVAILABLE + écriture `VALIDATE`). Protégés par `Authorization: Bearer CRON_SECRET` (`src/server/cron.ts`, comparaison à temps constant). Logique : `src/server/orders/jobs.ts`.
- Seed : recharge de démo idempotente de 50 000 FCFA par boutique (`Payment` SUCCEEDED + `TOPUP`), via `src/server/ledger` (seed lancé avec `--conditions=react-server`).
- `npm run test:integration` vérifie le cycle complet, les crons, le litige et **somme du grand livre = 0 / soldes = somme des lignes**.

## SasPay et retraits (phase 7)

- Client `src/server/saspay/client.ts` d'après docs.saspay.me (OpenAPI lue) : `createCheckoutSession`, `getCheckoutStatus`, `verifyPayment`, `initializePayout` (`Idempotency-Key`), `verifyPayout`. Montants en chaînes « 5000.00 » (`src/lib/saspay-rules.ts`). Opérateurs par pays : `src/config/saspay.ts`.
- Le webhook SasPay ne renvoie ni nos métadonnées ni l'id de session : il n'est qu'un **signal**. Recharge créditée seulement si session PAID + transaction SUCCESS, INBOUND, bon montant et bonne devise (`reconcilePayment`). Retrait : `reconcilePayout` (SUCCESS ⇒ `PAYOUT_SUCCESS`, FAILED/CANCELLED ⇒ `PAYOUT_FAIL`).
- Webhook `/api/webhooks/saspay` : signature `HMAC-SHA256(secret, "<ts>.<corps brut>")` hex (`X-Webhook-Signature`, `X-Webhook-Timestamp`, ±300 s), `WebhookEvent` stocké avant traitement, clé de dédoublonnage `événement:transaction:statut`.
- Retrait (`src/server/money/payouts.ts`) : règles `payoutBlock` (`src/lib/payout-rules.ts`), Payout PENDING + `PAYOUT_REQUEST` dans une transaction (verrou sur le profil + index unique partiel « un retrait ouvert »), envoi SasPay ; refus définitif ⇒ argent rendu ; erreur réseau ⇒ renvoi par la réconciliation (même clé d'idempotence).
- Numéro de retrait vérifié par SMS Brevo (`src/server/sms.ts`, `src/server/phone-verification.ts`, table `PhoneCode` hashée) ; changer de numéro remet `payoutPhoneVerifiedAt` à null.
- Frais : `saspayFeesPaidBy` → `fee_charge_mode` (`feeChargeMode`) ; SasPay l'ignore si l'option du compte n'est pas activée. Les frais ne sont pas encore passés au grand livre (TODO quand le barème SasPay sera confirmé).

## Administration (phase 8)

- Pages `/admin` (vue d'ensemble, graphiques d'activité 7/30/90 jours `?periode=` : visites par liens, inscriptions, commandes, ventes validées, revenu plateforme, taux de conversion — `src/server/admin/activity.ts`, `src/lib/activity-stats.ts`, `src/components/admin/ActivityChart.tsx` en HTML/CSS sans JS ; ventes de démo purgées exclues — + signaux anti-fraude), `boutiques` (badge vérifiée, suspension), `utilisateurs` (suspendre / bannir / réactiver ; jamais un admin ni soi-même : `canModerateProfile`), `moderation` (signalements, retrait de produit `Product.blockedAt`), `litiges`, `finances` (santé du grand livre, retraits, écritures, export CSV `/admin/finances/export?from=&to=`), `parametres` (table `Setting`, bornes `SETTING_BOUNDS`), `journal`.
- Actions : `src/app/(admin)/admin/actions.ts` (rôle revérifié + limite `adminActions`), logique `src/server/admin/` ; **chaque action écrit une ligne `AuditLog` dans la même transaction** (`audit()`).
- Litige (`resolveDispute`) : en faveur de l'affilié ⇒ commande VALIDATED + `validateCommission` ; de la boutique ⇒ CANCELLED + `releaseCommission`. Transitions conditionnelles (deuxième décision ⇒ conflit).
- Produit retiré (`blockedAt`) : exclu de la vitrine, du catalogue affiliés, des commandes et de `/p/[code]`. Signalement visiteur sur la page produit (`reportProductAction`, limite `reportsPerClient`).
- Anti-fraude (`getFraudSignals`, seuils `FRAUD_RULES`) : signaux à vérifier à la main, aucune sanction automatique. Règles pures : `src/lib/admin-rules.ts` (CSV protégé contre l'injection de formules).

## Finitions (phase 9)

- Pages `/contact` (formulaire sans compte ⇒ `ContactMessage`, limite `contactPerClient`, champ piège anti-robots ; traités dans `/admin/messages`) et `/confidentialite`.
- En-têtes de sécurité dans `next.config.ts` (`frame-ancestors 'none'`, nosniff, HSTS, Permissions-Policy ; `no-referrer` sur `/commande/*`). Pas de CSP de scripts (imposerait un nonce et des pages dynamiques).
- PWA : `src/app/manifest.ts`, icônes générées (`src/app/icon.tsx` : 192, 512, maskable ; `apple-icon.tsx`). `robots.ts` (espaces privés exclus) et `sitemap.ts` (vitrines actives, `use cache` 1 h).
- `not-found.tsx` et `error.tsx` globaux en français.

## Vérification du numéro de retrait

- Facultative. Numéro non vérifié ⇒ retrait `AWAITING_REVIEW` (argent déjà réservé par `PAYOUT_REQUEST`), validé ou refusé dans `/admin/retraits` (`src/server/admin/payouts.ts` : `approvePayout` ⇒ numéro vérifié + envoi SasPay ; refus ⇒ `failPayout` ⇒ `PAYOUT_FAIL`). Index unique « un retrait ouvert » inclut `AWAITING_REVIEW`.
- WhatsApp « à l'envers » : `issueWhatsappCode` (PhoneCode `channel = whatsapp`) → lien wa.me « AFFILIATOR 123456 » vers `WHATSAPP_BUSINESS_NUMBER` → webhook `/api/webhooks/whatsapp` (GET abonnement `WHATSAPP_VERIFY_TOKEN`, POST signé `X-Hub-Signature-256` avec `WHATSAPP_APP_SECRET`) → `confirmWhatsappCode` (le code ne vaut que si l'expéditeur = numéro de retrait). Règles pures : `src/lib/whatsapp.ts`.
- SMS Brevo inchangé (`channel = sms`), proposé seulement si `BREVO_API_KEY` est défini.

## Production et dev séparés

- Base de production marquée `Setting.databaseRole = "production"` (`src/lib/database-role.ts`) : `instrumentation.ts` (hors production), `prisma/seed.ts` et `tests/integration/guard.ts` refusent cette base. Ne jamais retirer ce marqueur.
- `scripts/ops/prepare-live.mts` : nettoyage des données de démo avant LIVE (aperçu par défaut, `--confirm` pour exécuter, rejouable sans effet). Exécuté le 2026-12-08.
- `env.ts` refuse une clé SasPay d'un autre mode que l'hôte (`sk_live_` ⇔ `https://api.saspay.me`).

## Variables d'environnement

Voir `.env.example`. Supabase utilise les **nouvelles clés** `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY`, **jamais exposées au navigateur** (pas de `NEXT_PUBLIC_` pour Supabase : le navigateur n'appelle jamais l'API Supabase ; seule exception, la redirection de connexion Google passe par le domaine Supabase). L'app refuse de démarrer si une variable obligatoire manque (`src/instrumentation.ts`) ; `SKIP_ENV_VALIDATION=1` uniquement pour lint/CI. SasPay hors production = **sandbox obligatoire** (vérifié au démarrage).

## Sécurité (non négociable)

- Toute écriture passe par le serveur (Server Actions / routes API). Chaque action vérifie : utilisateur, **rôle**, et **propriété de la ressource**. Toute entrée validée par zod.
- RLS activé sur toutes les tables, sans politique : l'API REST Supabase ne voit rien ; seul Prisma (rôle propriétaire) lit/écrit.
- Jamais d'IP complète stockée : empreinte = hash(IP tronquée + UA + `FINGERPRINT_SALT`).
- Limitation de débit (table `RateLimit`) sur OTP, connexion, clics, commandes.
- Journal d'audit (`AuditLog`) pour chaque action admin.

## Règles métier (section 6 du cahier des charges)

**Liens et attribution**
- Lien `/p/[code]`, code 8 caractères nanoid sans `0 O 1 l I` (`newLinkCode`).
- Ouverture : enregistrer le clic, poser le cookie `aff` (httpOnly, 30 jours, id du lien), rediriger vers `/b/[shopSlug]/[productId]`.
- Un clic compte une fois par empreinte, par lien, par 24 h. Robots (aperçu WhatsApp, Facebook, crawlers) : `isBot`, non comptés.
- Attribution : **code promo saisi > cookie du dernier lien > aucune**. Sans affilié, pas de commission.
- **Auto-achat interdit** : téléphone client = téléphone affilié ⇒ pas de commission.
- Le lien n'attribue que si l'affilié est `ACCEPTED` et le programme actif.

**Cycle commande → commission** (`c` = commission affilié, `f` = part plateforme)

| Événement | Commande | Commission | Grand livre |
|---|---|---|---|
| Formulaire client | `NEW` | `ESTIMATED` | — |
| Boutique confirme | `CONFIRMED` | `LOCKED` | `SHOP_AVAILABLE −(c+f)`, `SHOP_LOCKED +(c+f)` |
| Boutique livre | `DELIVERED` | `LOCKED` | — (lien de confirmation au client) |
| Client confirme ou 72 h sans contestation | `RECEIVED` | `MATURING`, `maturesAt = now + validationDays` | — |
| `maturesAt` atteint sans litige (cron) | `VALIDATED` | `AVAILABLE` | `SHOP_LOCKED −(c+f)`, `AFFILIATE_AVAILABLE +c`, `PLATFORM_REVENUE +f` |
| Annulation avant `VALIDATED` | `CANCELLED` | `RELEASED` | si bloquée : `SHOP_LOCKED −(c+f)`, `SHOP_AVAILABLE +(c+f)` |
| Litige | `DISPUTED` | `FROZEN` | — ; décision admin ⇒ validation ou libération |

- Confirmation possible seulement si `SHOP_AVAILABLE ≥ c + f` (sinon message + bouton « Recharger »). Sous le seuil d'alerte : notification ; à 0 : produits masqués du catalogue affiliés.
- Calcul (fonction pure testée) : `PERCENT` → `c = floor(unitPrice × qty × value / 100)` ; `FIXED` → `c = value × qty` ; `f = ceil(c × platformRateBps / 10000)`. Tout est **figé** dans `Commission` à la création de la commande.
- Paramètres (`Setting`) : `platformRateBps` 1000, `minTopup` 5000, `minPayout` 2000, `defaultValidationDays` 7, `autoReceiveHours` 72, `shopLowBalanceAlert` 2000, `maxOrdersPerCustomerPerDay` 5, `saspayFeesPaidBy` (TODO).

## Argent et SasPay (section 7 — zéro tolérance)

- Montants = **entiers FCFA**, jamais de flottants.
- Toute variation = une `LedgerTransaction` dont les lignes **somment à 0**, dans une transaction Prisma (`Serializable` ou `SELECT … FOR UPDATE` sur les comptes).
- Lignes **jamais modifiées ni supprimées** (trigger SQL qui bloque) ; correction = transaction inverse `ADJUSTMENT`.
- `LedgerAccount.balance` mis à jour dans la même transaction ; aucun solde négatif sauf `SASPAY_EXTERNAL` (contrainte CHECK en base).
- `idempotencyKey` unique par transaction (`lock:<orderId>`, `validate:<orderId>`, `topup:<paymentId>`…) : rejouer ne fait rien.
- **Seul `src/server/ledger/` écrit dans les tables du grand livre** (`postTransaction()`, `getBalance()`, une fonction par opération).
- Flux : recharge (`Payment` PENDING → page SasPay → **webhook** ⇒ `TOPUP` : `SASPAY_EXTERNAL −m`, `SHOP_AVAILABLE +m`) ; retrait (≥ `minPayout`, ≤ solde, un seul en cours, numéro non modifié depuis 48 h, 18 ans+ ⇒ `PAYOUT_REQUEST` : `AFFILIATE_AVAILABLE −m`, `AFFILIATE_PAYOUT_PENDING +m`) ; succès ⇒ `PAYOUT_SUCCESS` : `PAYOUT_PENDING −m`, `SASPAY_EXTERNAL +m` ; échec ⇒ `PAYOUT_FAIL` : `PAYOUT_PENDING −m`, `AFFILIATE_AVAILABLE +m` + notification.
- **Lire https://docs.saspay.me avant d'écrire le client SasPay** ; n'inventer aucun endpoint ni champ ; réutiliser `reference/saspay/` s'il existe.
- En-tête `Idempotency-Key` sur paiements, versements, relances.
- Webhook `/api/webhooks/saspay` : corps brut → signature HMAC → horodatage < 5 min → stockage `WebhookEvent` AVANT traitement → ignorer si déjà traité → traitement en transaction → 200 (500 en cas d'erreur pour relance).
- **Jamais de crédit au retour navigateur** : la page de retour affiche « paiement en cours de vérification ».
- Versements : IP de sortie fixe en liste blanche SasPay : `/payouts/` passent par le proxy Fixie (`SASPAY_PROXY_URL` ou `FIXIE_URL`, `ProxyAgent` d'undici) ; le reste de l'API SasPay sort en direct. Frais SasPay : paramètre, pas de % en dur.

## Points ouverts (TODO, ne pas inventer)

Pays de lancement et devise (XOF/XAF) · clés SasPay · activation des payouts SasPay · frais SasPay et qui les paie · fournisseur SMS (vérification du numéro avant retrait) · SMTP de production pour les emails de connexion · (IP fixe : proxy Fixie, IP à déclarer chez SasPay).
