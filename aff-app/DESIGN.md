# Design — Plateforme d'affiliation WhatsApp

> À donner à Claude Code **avec** `PROMPT_CLAUDE_CODE.md`. Ce fichier décrit l'apparence ; le prompt décrit le fonctionnement.
> Maquettes de référence : [canevas de design](https://claude.ai/artifact/51M6SCsoSmwNdhzfPMYKre) (landing, 6 écrans mobiles, 3 écrans ordinateur).
> Place ce fichier à la racine du projet sous le nom `DESIGN.md` et mentionne-le dans `CLAUDE.md`.

---

## 1. Direction artistique

**Clair, chaleureux, digne de confiance.** Fond blanc cassé, vert WhatsApp pour l'action et l'énergie, vert foncé pour la marque et les boutons principaux, **jaune foncé réservé à l'argent gagné** (commissions, gains, retraits). Pas de dégradés, pas d'ombres lourdes, pas d'emoji dans l'interface : des aplats, des bordures fines et de grands rayons.

Règle d'or des couleurs :
- **Vert foncé** = action principale de la marque (Commencer, Confirmer, Ajouter).
- **Vert WhatsApp** = tout ce qui ouvre ou imite WhatsApp (Commander via WhatsApp, Partager, Écrire au client) et les petites touches de marque (logo, pastilles).
- **Jaune foncé** = argent de l'affilié (montant gagné, bouton Retirer, badges « Tu gagnes … »). Ne pas l'utiliser pour autre chose, sauf un compteur à traiter.
- **Rouge** = seulement erreurs, annulation, litige, échec.

---

## 2. Couleurs (tokens)

| Rôle | Hex | Usage |
|---|---|---|
| `bg` | `#F7F8F5` | fond des pages |
| `surface` | `#FFFFFF` | cartes, barres, formulaires |
| `border` | `#E3E8E2` | bordures des cartes |
| `border-strong` | `#CFD8D1` | bordures des champs, boutons secondaires |
| `divider` | `#EEF1ED` | lignes de tableau, séparateurs |
| `text` | `#0F1F17` | texte principal |
| `text-2` | `#3E4F45` | texte secondaire, paragraphes |
| `muted` | `#55635A` | légendes, métadonnées (contraste ≥ 4.5:1 sur blanc) |
| `green-wa` | `#25D366` | vert WhatsApp — fonds uniquement, **texte dessus en `#0B2E1F`** |
| `green-wa-soft` | `#E3F8EA` | fonds doux, élément actif du menu, badge « Confirmée » |
| `green-wa-tint` | `#F2FBF5` | lignes sélectionnées, zones de lien |
| `green-dark` | `#075E54` | boutons principaux (texte blanc), liens, montants de prix |
| `green-darker` | `#043F38` | survol des boutons et liens |
| `green-ink` | `#0B2E1F` | texte sur vert WhatsApp, fond du menu admin |
| `yellow` | `#C8960C` | jaune foncé — boutons « Retirer », compteurs ; **texte dessus en `#1F1600`** |
| `yellow-light` | `#F2CE5C` | montant mis en avant sur fond vert foncé |
| `yellow-soft` | `#FBF1D3` | badges « Tu gagnes », fonds des encadrés argent |
| `yellow-tint` | `#FDF7E6` | cartes argent, champ code promo |
| `yellow-border` | `#E8C866` | bordure des cartes argent |
| `yellow-text` | `#8A6500` | sur-titres de section, texte jaune sur blanc |
| `yellow-ink` | `#5C4300` | texte dans les badges jaunes |
| `danger` | `#9F1D14` | texte erreur / litige / échec |
| `danger-soft` | `#FDE7E4` | fond des badges d'erreur |

**Interdits** : texte blanc sur `#25D366` ou sur `#C8960C` (contraste insuffisant) ; vert WhatsApp comme couleur de texte.

### Thème daisyUI (Tailwind CSS v4 + daisyUI 5)

À adapter à la syntaxe de la version installée :

```css
@import "tailwindcss";
@plugin "daisyui";
@plugin "daisyui/theme" {
  name: "affiliation";
  default: true;
  prefersdark: false;
  color-scheme: light;

  --color-base-100: #FFFFFF;
  --color-base-200: #F7F8F5;
  --color-base-300: #E3E8E2;
  --color-base-content: #0F1F17;

  --color-primary: #075E54;          /* vert foncé */
  --color-primary-content: #FFFFFF;
  --color-secondary: #25D366;        /* vert WhatsApp */
  --color-secondary-content: #0B2E1F;
  --color-accent: #C8960C;           /* jaune foncé */
  --color-accent-content: #1F1600;
  --color-neutral: #0B2E1F;
  --color-neutral-content: #FFFFFF;

  --color-info: #0E6E9E;     --color-info-content: #FFFFFF;
  --color-success: #075E54;  --color-success-content: #FFFFFF;
  --color-warning: #C8960C;  --color-warning-content: #1F1600;
  --color-error: #B42318;    --color-error-content: #FFFFFF;

  --radius-selector: 999px;  /* pastilles, badges */
  --radius-field: 0.875rem;  /* champs et boutons : 14px */
  --radius-box: 1.25rem;     /* cartes : 20px */
  --border: 1px;
  --depth: 0;
  --noise: 0;
}

@theme {
  --font-display: "Bricolage Grotesque", Inter, system-ui, sans-serif;
  --font-sans: Inter, system-ui, sans-serif;
  --color-wa: #25D366;
  --color-wa-soft: #E3F8EA;
  --color-wa-tint: #F2FBF5;
  --color-ink: #0B2E1F;
  --color-gold-soft: #FBF1D3;
  --color-gold-tint: #FDF7E6;
  --color-gold-border: #E8C866;
  --color-gold-text: #8A6500;
  --color-gold-ink: #5C4300;
  --color-gold-light: #F2CE5C;
  --color-muted: #55635A;
  --color-text-2: #3E4F45;
}
```

Pas de thème sombre au MVP (le fond clair est demandé). Prévoir les tokens pour l'ajouter plus tard.

---

## 3. Typographie

- **Titres** : *Bricolage Grotesque* 800 (et 600 pour les sous-titres), via `next/font/google`.
- **Texte et interface** : *Inter* 400 / 500 / 600 / 700, via `next/font/google`.
- Chiffres des montants : Inter 700 avec `font-variant-numeric: tabular-nums` dans les tableaux.

| Style | Taille | Graisse | Usage |
|---|---|---|---|
| Display | `clamp(40px, 6vw, 64px)` / 1.02 | 800 | titre du héros de la landing |
| H1 page | 30px (ordinateur) / 26px (mobile) | 800 | titre de page |
| H2 section landing | `clamp(30px, 4vw, 42px)` / 1.1 | 800 | sections |
| H2 carte | 18–19px | 800 | titres de cartes |
| Montant héros | 38–40px, Bricolage | 800 | solde disponible |
| Corps | 15–16px / 1.5 | 400 | paragraphes |
| Corps landing | 17–19px / 1.55 | 400 | textes de la landing |
| Légende | 12–13px | 500–600 | métadonnées, badges |
| Sur-titre | 14px, majuscules, +1px | 700, `yellow-text` | « COMMENT ÇA MARCHE » |

Champs de saisie : **16px minimum** (évite le zoom automatique sur iPhone).

---

## 4. Espacements, rayons, tailles

- Grille d'espacement de 4px ; gaps habituels : 8, 10, 12, 14, 16, 20, 24.
- Rayons : badges et pastilles `999px` ; boutons et champs `12–14px` ; cartes `16–20px` ; grandes cartes et téléphone `22–28px`.
- Bordures : 1px `border` pour les cartes, 1.5px `border-strong` pour les champs et boutons secondaires, 2px `green-dark` pour un champ actif.
- Ombres : **aucune** (ou `0 1px 2px rgb(0 0 0 / .04)` au maximum).
- Cibles tactiles **≥ 44px** ; boutons principaux mobiles **54–58px** de haut, pleine largeur.
- Conteneur de page publique : `max-width: 1200px`, `padding-inline: 24px`.
- Mobile conçu pour **360–390px** ; padding latéral 16–20px.

---

## 5. Icônes et images

- **lucide-react**, taille 18–22, `strokeWidth` 2 (2.2–2.4 pour les petites icônes dans les boutons). Toujours `aria-hidden` sauf bouton icône seul (alors `aria-label`).
- Icônes utilisées dans les maquettes : `Link`, `ShoppingBag`, `MessageCircle`, `Check`, `ShieldCheck`, `Wallet`, `Users`, `Copy`, `Download`, `Share`, `House`, `User`, `ChartColumn`, `Settings`, `ChevronLeft`, `ChevronDown`, `Search`, `Plus`, `SquareCheck`.
- Logo provisoire : carré arrondi vert WhatsApp avec l'icône `Link` en `green-ink`, suivi du nom en Bricolage 800.
- Photos produits : carrées ou 4:3, `object-fit: cover`, rayon 12–16px. Sans photo : fond `#DDE7DF` + texte `muted` « Photo du produit ».
- Avatars : cercle avec initiale ; fonds en rotation `green-wa` / `yellow-light` / `#CDEFD8`.

---

## 6. Composants

Construire ces composants dans `src/components/ui/` (sur base daisyUI, styles ajustés) :

| Composant | Description |
|---|---|
| `Button` | variantes `primary` (vert foncé, texte blanc), `whatsapp` (vert WA, texte `green-ink`, icône MessageCircle), `money` (jaune foncé, texte `#1F1600`), `outline` (blanc, bordure `border-strong`), `ghost`, `danger-outline` (texte rouge). Tailles `sm` 36px, `md` 44–46px, `lg` 54–58px. |
| `Card` | blanc, bordure `border`, rayon 16–20px, padding 16–24px. Variante `money` : fond `yellow-tint`, bordure `yellow-border`. Variante `brand` : fond `green-dark`, texte blanc, montant en `yellow-light`. |
| `StatCard` | libellé 13px `muted`, valeur 22–26px 700, légende 12px. |
| `StatusBadge` | pastille 12px 700 : Nouvelle (jaune soft / `yellow-ink`), Confirmée (`green-wa-soft` / `green-dark`), Livrée (`#EEF1ED` / `#33453B`), Reçue (idem Livrée + icône), Validée (`green-dark` / blanc), Annulée (`#EEF1ED` / `muted`), Litige (`danger-soft` / `danger`). Retraits : En cours (jaune), Payé (vert foncé), Échoué (rouge). |
| `EarnBadge` | « Tu gagnes 1 500 » : fond `yellow-soft`, texte `yellow-ink`, rayon 6–8px. |
| `MoneyAmount` | formatage `Intl.NumberFormat('fr-FR')` + « FCFA » optionnel ; `+` vert foncé pour un gain, `−` pour un retrait. |
| `CopyField` | lien en pointillés verts (`green-wa-tint`, bordure dashed `#7FD9A0`) + bouton « Copier » ; retour « Copié ! » animé. |
| `PhoneInput` | bouton indicatif pays + champ `tel` 56px. |
| `OtpInput` | 6 cases de 48px, passage automatique à la case suivante, collage du code entier. |
| `QuantityStepper` | − / valeur / +, boutons 44px. |
| `Tabs` / `FilterPills` | pastilles 38px ; active = fond vert foncé texte blanc. |
| `BottomNav` (mobile) | 4 onglets, icône 22px + libellé 12px ; actif en `green-dark` 700. Fond blanc, bordure haute. |
| `SideNav` (ordinateur) | 220–260px, liens 44px, actif sur fond `green-wa-soft`. Version admin : fond `green-ink`, actif `green-dark`. |
| `StatusTimeline` | pastilles 12px : faite = vert WA, à venir = cercle vide `border-strong`. |
| `WhatsAppPreview` | fond `#ECE5DD`, bulle envoyée `#DCF8C6` rayon 12px — pour les aperçus de messages. |
| `EmptyState` | icône 40px dans un rond `green-wa-soft`, titre, phrase, bouton principal. |
| `Toast` | daisyUI `toast` en bas (mobile) / en haut à droite (ordinateur). |

---

## 7. Mouvement (motion)

- Apparition des cartes : `opacity 0→1`, `y 8→0`, 200 ms, `ease-out`, décalage de 40 ms entre éléments d'une liste.
- Bouton « Copier » : l'icône se change en `Check` 1.5 s.
- Changement de statut d'une commande : le badge fait un fondu enchaîné ; la ligne se surligne 600 ms en `green-wa-tint`.
- Montant du solde : compteur qui monte de l'ancienne à la nouvelle valeur (400 ms) après un retrait ou une validation.
- Respecter `prefers-reduced-motion` (animations coupées).

---

## 8. Pages

Les pages marquées ✅ sont dessinées dans le canevas ; reproduis-les fidèlement. Les autres suivent les mêmes composants.

### Public
- ✅ **Landing `/`** — en-tête (logo, 4 ancres, Se connecter, Commencer) ; héros 2 colonnes : badge « Affiliation honnête, pensée pour WhatsApp », titre « Partage sur WhatsApp. **Gagne sur chaque vente.** » (2e ligne en vert foncé), sous-titre, boutons « Je veux gagner des commissions » (jaune) et « J'ai une boutique » (vert foncé), 3 garanties cochées ; à droite, un téléphone stylisé montrant un statut WhatsApp avec la carte produit et l'encadré jaune « Ta commission +1 500 FCFA ». Puis : « Comment ça marche » (2 cartes : boutiques en vert doux, affiliés en jaune doux, 3 étapes numérotées chacune) ; « Confiance » (4 cartes avec icône) ; bande vert foncé « Combien je gagne ? » avec la carte de calcul ; « Charte éthique » (4 points) ; grand encadré vert WhatsApp « Tes contacts valent plus que tu ne crois » + bouton noir-vert ; pied de page.
- ✅ **Connexion `/connexion`** — logo, titre « Connecte-toi avec ton numéro », champ indicatif + numéro, bouton « Recevoir mon code », étape OTP (6 cases), encadré jaune « Ce numéro sert aussi à recevoir tes gains », mention charte et conditions.
- **Bienvenue `/bienvenue`** — 2 grandes cartes à choisir (Boutique en vert, Affilié en jaune), cochables toutes les deux ; puis nom, ville, date de naissance, case charte.
- **Charte et conditions** — page de lecture, max 720px, titres Bricolage, sommaire.

### Client (sans compte)
- ✅ **Page produit `/b/[shopSlug]/[productId]`** — barre boutique (logo, nom, badge vérifiée, « 97 % de commandes validées », lien vitrine) ; carrousel photo avec points ; badge jaune « Recommandé par [affilié] » quand un affilié est attribué ; titre, prix en vert foncé, description ; carte « Commander » : nom, numéro WhatsApp, quantité, ville/quartier, code promo (prérempli, style jaune), total, bouton vert WhatsApp « Commander via WhatsApp », mention « Tu règles directement avec la boutique ».
- **Vitrine `/b/[shopSlug]`** — en-tête boutique + note de confiance, grille 2 colonnes (mobile) / 4 (ordinateur) de cartes produit.
- ✅ **Commande envoyée `/commande/[numero]`** — rond vert avec coche, « Commande enregistrée », carte récapitulatif avec numéro en badge vert, aperçu du message WhatsApp, gros bouton « Continuer sur WhatsApp », encadré jaune sur la confirmation de réception.
- **Confirmation de réception** — même style : produit, deux boutons « Oui, j'ai bien reçu » (vert foncé) et « J'ai un problème » (outline rouge).

### Affilié (mobile d'abord, barre d'onglets : Accueil, Catalogue, Mes gains, Profil)
- ✅ **Accueil `/affilie`** — « Bonjour, [prénom] » + badge de niveau jaune ; carte vert foncé « Disponible à retirer » (montant en `yellow-light`), en attente, déjà retiré, bouton jaune « Retirer vers mobile money » ; 3 stats (clics, commandes, validées) ; « À partager aujourd'hui » : lignes produit avec `EarnBadge` et bouton carré vert WhatsApp « Partager ».
- **Catalogue `/affilie/catalogue`** — recherche, pastilles de catégories, tri « Meilleure commission », cartes produit avec note de confiance de la boutique et bouton « Rejoindre » ou « Partager ».
- ✅ **Kit de partage `/affilie/catalogue/[productId]`** — produit + commission ; carte « Ton lien unique » (`CopyField`) + code promo ; « Texte prêt à envoyer » + copier ; « Visuel pour ton statut » (aperçu 9:16 vert foncé, prix en jaune) + téléchargements ; bouton vert WhatsApp pleine largeur ; rappel anti-spam.
- **Mes liens `/affilie/liens`** — liste : produit, clics, commandes, gains par lien.
- **Commissions `/affilie/commissions`** — filtres par statut, lignes commande avec `StatusBadge` et date de libération.
- ✅ **Mes gains `/affilie/portefeuille`** — 3 tuiles (Disponible en jaune, En attente, Déjà retiré) ; carte « Retirer » : montant, pastilles 5 000 / 10 000 / Tout, numéro de destination + Changer, bouton jaune « Retirer X FCFA », minimum ; historique avec badges.
- **Profil** — infos, numéro de retrait (avec avertissement du délai de 48 h après changement), code promo, déconnexion.

### Boutique (ordinateur d'abord, menu latéral ; sur mobile, barre d'onglets Accueil, Produits, Commandes, Portefeuille)
- ✅ **Tableau de bord `/boutique`** — titre + mois, bouton « Ajouter un produit » ; carte vert foncé du portefeuille (solde, bloqué, bouton vert WhatsApp « Recharger ») + carte jaune « Note de confiance » ; 4 stats ; « Commandes à traiter » avec bouton « Confirmer » ; « Meilleurs affiliés ».
- **Produits** — tableau/grille avec photo, prix, visible, dans le programme, actions ; formulaire produit en 2 colonnes (photos à gauche, champs à droite) avec glisser-déposer des photos.
- **Programme** — choix Pourcentage / Montant fixe (2 grandes options), valeur, délai de validation, approbation requise, aperçu « Sur un produit à 10 000 FCFA, l'affilié gagne … ».
- **Affiliés** — onglets Demandes / Actifs / Exclus ; ligne : avatar, ventes, gains, actions Accepter / Refuser / Exclure.
- ✅ **Commandes `/boutique/commandes`** — recherche, pastilles de statut avec compteurs, tableau (commande, client, affilié, montant, statut, action contextuelle : Confirmer / Marquer livrée) ; panneau de détail à droite : client, bouton « Écrire au client » (vert WA), encadré jaune commission + part plateforme + montant bloqué, `StatusTimeline`, boutons Confirmer / Annuler.
- **Portefeuille** — solde disponible et bloqué, bouton Recharger (montants rapides), historique des mouvements, alerte jaune si solde bas.
- **Paramètres** — profil boutique, logo, numéro WhatsApp, vérification.

### Administrateur (menu latéral vert très foncé)
- ✅ **Finances `/admin/finances`** — badge vert « Grand livre équilibré · somme = 0 » (rouge si ≠ 0) ; 4 stats (revenu plateforme en carte jaune) ; tableau des retraits avec référence SasPay et statut ; dernières écritures du grand livre (débits en rouge, crédits en vert foncé) ; export CSV.
- **Vue d'ensemble, Boutiques, Utilisateurs, Modération, Litiges, Paramètres** — même gabarit : titre, filtres en pastilles, tableau dans une carte avec défilement horizontal, panneau de détail à droite pour l'élément sélectionné.

---

## 9. Responsive

- **Mobile (< 768px)** : une colonne ; barre d'onglets fixe en bas pour affilié et boutique ; menus latéraux masqués ; tableaux transformés en listes de cartes (ou défilement horizontal pour l'admin) ; boutons principaux pleine largeur.
- **Tablette (768–1023px)** : grilles 2 colonnes ; menu latéral replié en icônes.
- **Ordinateur (≥ 1024px)** : menu latéral 240px ; contenu `max-width: 1200px` ; panneaux de détail à droite.
- Landing : héros en colonne sur mobile (téléphone stylisé sous le texte, largeur 300px).

---

## 10. Textes et ton

- Tutoiement pour les affiliés et les clients (public jeune) ; vouvoiement possible côté boutique si tu préfères — reste cohérent par espace.
- Phrases courtes, verbes d'action sur les boutons (« Recevoir mon code », « Retirer 12 500 FCFA », « Continuer sur WhatsApp »).
- Toujours montrer **combien** et **quand** : « Tu gagnes 1 500 », « libre le 14 déc. ».
- Jamais de promesse de revenu (« deviens riche ») ; la landing ne contient aucun chiffre inventé.
- Remplacer `[Nom de l'app]`, `[domaine]` et `+[000]` par les vraies valeurs (constantes centralisées).

---

## 11. Accessibilité

- Contrastes AA : vérifier chaque couple de la section 2 ; texte gris au minimum `#55635A` sur blanc.
- Vrais `<button>`, `<a href>`, `<label>` ; focus visible (anneau 2px `green-dark`, décalage 2px).
- `aria-current="page"` sur l'onglet actif ; `aria-label` sur les boutons icônes.
- Statuts jamais signalés par la couleur seule : toujours un mot dans le badge.
