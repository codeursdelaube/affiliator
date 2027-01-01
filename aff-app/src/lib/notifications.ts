/**
 * Règles pures de ciblage, dédoublonnage et astuces hebdomadaires pour les notifications.
 */

export type BroadcastAudience =
  | "shops_no_products"
  | "shops_no_program"
  | "shops_zero_balance"
  | "shops_all"
  | "affiliates_all"
  | "all";

export const BROADCAST_AUDIENCES: { value: BroadcastAudience; label: string }[] = [
  { value: "shops_no_products", label: "Boutiques sans produit" },
  { value: "shops_no_program", label: "Boutiques sans programme actif" },
  { value: "shops_zero_balance", label: "Boutiques à solde 0 FCFA" },
  { value: "shops_all", label: "Toutes les boutiques actives" },
  { value: "affiliates_all", label: "Tous les affiliés actifs" },
  { value: "all", label: "Tous les utilisateurs actifs" },
];

export const SAFE_HREF_OPTIONS = [
  { value: "/boutique/produits/nouveau", label: "Ajouter un produit (/boutique/produits/nouveau)" },
  { value: "/boutique/programme", label: "Configurer le programme (/boutique/programme)" },
  { value: "/boutique/portefeuille", label: "Recharger le portefeuille (/boutique/portefeuille)" },
  { value: "/boutique/commandes", label: "Voir les commandes (/boutique/commandes)" },
  { value: "/affilie/catalogue", label: "Catalogue affilié (/affilie/catalogue)" },
  { value: "/affilie/portefeuille", label: "Portefeuille affilié (/affilie/portefeuille)" },
  { value: "/affilie", label: "Accueil affilié (/affilie)" },
  { value: "/boutique", label: "Accueil boutique (/boutique)" },
] as const;

export function isSafeInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//") && href.length <= 160;
}

/** Numéro de semaine ISO approximatif (ex. "2026-W52") pour limiter les astuces à 1 / semaine. */
export function weekKey(date: Date): string {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const days = Math.floor((date.getTime() - start.getTime()) / (24 * 3600 * 1000));
  const week = Math.floor(days / 7) + 1;
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Fenêtre de 3 jours (anti-spam des rappels automatiques). */
export function threeDayBucket(date: Date): string {
  return String(Math.floor(date.getTime() / (3 * 24 * 3600 * 1000)));
}

/** Vrai uniquement le 1er janvier (UTC). */
export function isNewYearDay(date: Date): boolean {
  return date.getUTCMonth() === 0 && date.getUTCDate() === 1;
}

/** Clé de dédoublonnage unique par utilisateur et par année. */
export function newYearDedupeKey(profileId: string, year: number): string {
  return `new-year:${profileId}:${year}`;
}

/** Contenu des vœux du 1er janvier pour l'année indiquée. */
export function newYearMessage(year: number): { title: string; body: string } {
  return {
    title: `Bonne année ${year}`,
    body: `Toute l'équipe d'Affiliator te souhaite une excellente année ${year}, pleine de santé, de réussite et de belles ventes.`,
  };
}

export const SHOP_TIPS: readonly { title: string; body: string; href: string }[] = [
  {
    title: "Astuce pour attirer plus d'affiliés",
    body: "Partage le lien de ta vitrine sur TikTok et en statut WhatsApp en précisant la commission offerte par vente.",
    href: "/boutique/programme",
  },
  {
    title: "Des photos nettes vendent mieux",
    body: "Ajoute 2 à 3 photos claires sur tes meilleurs produits : les affiliés les choisissent en priorité.",
    href: "/boutique/produits",
  },
  {
    title: "Confirme tes commandes rapidement",
    body: "Un bon taux de validation rassure les affiliés et fait remonter ta boutique dans leur catalogue.",
    href: "/boutique/commandes",
  },
];

export const AFFILIATE_TIPS: readonly { title: string; body: string; href: string }[] = [
  {
    title: "Astuce de partage WhatsApp",
    body: "Publie un produit attractif en statut WhatsApp en fin de journée (18h-21h) avec ton lien unique.",
    href: "/affilie/catalogue",
  },
  {
    title: "Mise sur les boutiques vérifiées",
    body: "Les boutiques avec un fort taux de validation sécurisent tes commissions plus rapidement.",
    href: "/affilie/catalogue",
  },
  {
    title: "Rappelle ton code promo",
    body: "Ajoute toujours ton code promo en légende : même si le client commande plus tard, la vente t'est attribuée.",
    href: "/affilie/liens",
  },
];
