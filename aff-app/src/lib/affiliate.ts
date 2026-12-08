/**
 * Règles de l'espace affilié, pures et testées : gain affiché, tri du catalogue, action proposée
 * selon l'adhésion, texte prêt à partager.
 */
import { computeCommission, type CommissionRule } from "@/lib/commission";

export type MembershipState = "PENDING" | "ACCEPTED" | "REJECTED" | "EXCLUDED";

/** Ce que gagne l'affilié pour UNE unité vendue au prix affiché (0 si la règle est invalide). */
export function earnPerUnit(rule: CommissionRule, price: number, platformRateBps: number): number {
  try {
    return computeCommission(rule, price, 1, platformRateBps).affiliateAmount;
  } catch {
    return 0;
  }
}

export const CATALOG_SORTS = ["commission", "recent", "price-asc"] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export function parseCatalogSort(value: string | undefined): CatalogSort {
  return (CATALOG_SORTS as readonly string[]).includes(value ?? "") ? (value as CatalogSort) : "commission";
}

/** Tri du catalogue : meilleure commission (défaut), nouveautés, prix croissant. Stable, sans mutation. */
export function sortCatalog<T extends { earn: number; price: number; createdAt: Date; id: string }>(
  items: readonly T[],
  sort: CatalogSort,
): T[] {
  const tie = (a: T, b: T) => b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
  const sorted = [...items];
  if (sort === "commission") sorted.sort((a, b) => b.earn - a.earn || tie(a, b));
  else if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price || tie(a, b));
  else sorted.sort(tie);
  return sorted;
}

/**
 * Action proposée sur un produit du catalogue :
 * join = rejoindre le programme · pending = demande envoyée · share = partager · blocked = refusé ou exclu.
 */
export type CatalogAction = "join" | "pending" | "share" | "blocked";

export function catalogAction(status: MembershipState | null | undefined): CatalogAction {
  switch (status) {
    case "ACCEPTED":
      return "share";
    case "PENDING":
      return "pending";
    case "REJECTED":
    case "EXCLUDED":
      return "blocked";
    default:
      return "join";
  }
}

/** Statut d'une nouvelle adhésion : immédiate si le programme est ouvert, sinon en attente. */
export function initialMembershipStatus(requiresApproval: boolean): MembershipState {
  return requiresApproval ? "PENDING" : "ACCEPTED";
}

/** Texte prêt à envoyer sur WhatsApp (sans emoji, phrases courtes, lien et code promo). */
export function shareMessage(input: {
  title: string;
  price: string; // déjà formaté : « 15 000 FCFA »
  shopName: string;
  link: string;
  promoCode?: string | null;
}): string {
  const lines = [`${input.title} à ${input.price}, chez ${input.shopName}.`, `Commande ici : ${input.link}`];
  if (input.promoCode) lines.push(`Ou donne mon code ${input.promoCode} en commandant.`);
  return lines.join("\n");
}

/** Lien WhatsApp sans destinataire : l'affilié choisit son statut, un groupe ou un contact. */
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
