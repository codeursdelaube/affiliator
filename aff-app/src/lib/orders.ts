/**
 * Règles des liens et des commandes (section 6 du cahier des charges), pures et testées :
 * robots, choix de l'attribution, transitions de statut, messages WhatsApp.
 */

/**
 * Robots et aperçus de liens (WhatsApp, Facebook, Telegram, moteurs de recherche…) :
 * leurs visites ne comptent pas comme des clics et ne posent pas de cookie d'attribution.
 */
const BOT_UA =
  /(?<!cu)bot\b|bot\/|crawler|spider|crawl|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|twitterbot|discordbot|slackbot|linkedinbot|embedly|pinterest|skypeuripreview|vkshare|quora link preview|redditbot|applebot|bingpreview|googleother|google-inspectiontool|headlesschrome|lighthouse|python-requests|python-urllib|curl\/|wget\/|go-http-client|okhttp|axios\/|node-fetch|undici|java\/|libwww|httpclient|preview/i;

export function isBot(userAgent: string | null | undefined): boolean {
  if (!userAgent || userAgent.trim().length < 10) return true;
  return BOT_UA.test(userAgent);
}

/** Code promo saisi : espaces retirés, majuscules ; vide ⇒ null. */
export function normalizePromoCode(input: string | null | undefined): string | null {
  const code = (input ?? "").replace(/\s+/g, "").toUpperCase();
  return code.length ? code : null;
}

export type AttributionCandidate = { affiliateId: string; source: "PROMO_CODE" | "LINK" };

/**
 * Priorité d'attribution : code promo saisi > cookie du dernier lien > numéro client lié (30 j) > aucune.
 * Chaque candidat a déjà été vérifié (affilié accepté, programme actif, même boutique).
 * Auto-achat : si le téléphone du client est celui de l'affilié, pas de commission.
 */
export function chooseAttribution(input: {
  promo: AttributionCandidate | null;
  cookie: AttributionCandidate | null;
  phoneBinding?: AttributionCandidate | null;
  customerPhone: string;
  affiliatePhones: Record<string, readonly (string | null | undefined)[]>;
}): AttributionCandidate | null {
  const candidate = input.promo ?? input.cookie ?? input.phoneBinding ?? null;
  if (!candidate) return null;
  const phones = input.affiliatePhones[candidate.affiliateId] ?? [];
  if (phones.some((p) => p && p === input.customerPhone)) return null;
  return candidate;
}

export type OrderState = "NEW" | "CONFIRMED" | "DELIVERED" | "RECEIVED" | "VALIDATED" | "CANCELLED" | "DISPUTED";
export type ShopOrderAction = "confirm" | "deliver" | "cancel";

/**
 * Actions de la boutique sur une commande. Une commande reçue ne peut plus être annulée par la
 * boutique (seul un litige, tranché par l'admin, peut alors la remettre en cause).
 */
const FROM: Record<ShopOrderAction, readonly OrderState[]> = {
  confirm: ["NEW"],
  deliver: ["CONFIRMED"],
  cancel: ["NEW", "CONFIRMED", "DELIVERED"],
};

export function allowedFrom(action: ShopOrderAction): readonly OrderState[] {
  return FROM[action];
}

export function canShopAct(status: OrderState, action: ShopOrderAction): boolean {
  return FROM[action].includes(status);
}

/** Actions proposées à la boutique selon le statut (l'action principale en premier). */
export function shopActions(status: OrderState): ShopOrderAction[] {
  return (["confirm", "deliver", "cancel"] as const).filter((a) => canShopAct(status, a));
}

/** Étapes affichées dans la frise de statut. */
export const ORDER_STEPS = ["NEW", "CONFIRMED", "DELIVERED", "RECEIVED", "VALIDATED"] as const;

/** Index de l'étape atteinte dans ORDER_STEPS (-1 pour annulée, litige figé à « reçue »). */
export function stepIndex(status: OrderState): number {
  if (status === "CANCELLED") return -1;
  if (status === "DISPUTED") return ORDER_STEPS.indexOf("DELIVERED");
  return ORDER_STEPS.indexOf(status);
}

/** Message envoyé par le client à la boutique après sa commande. */
export function customerOrderMessage(input: {
  shopName: string;
  number: string;
  title: string;
  quantity: number;
  total: string;
  customerName: string;
  city?: string | null;
}): string {
  const lines = [
    `Bonjour ${input.shopName}, je viens de commander sur Affiliator.`,
    `Commande ${input.number} : ${input.title} × ${input.quantity}, total ${input.total}.`,
    `Nom : ${input.customerName}${input.city ? `, ${input.city}` : ""}.`,
  ];
  return lines.join("\n");
}

/** Message de la boutique au client à la livraison, avec le lien de confirmation de réception. */
export function deliveryMessage(input: { customerName: string; number: string; confirmUrl: string }): string {
  const first = input.customerName.split(" ")[0];
  return [
    `Bonjour ${first}, ta commande ${input.number} a été livrée.`,
    `Confirme la réception ici, ça prend 5 secondes : ${input.confirmUrl}`,
  ].join("\n");
}

/** Lien wa.me vers un numéro E.164 (« + » retiré), avec un message prérempli. */
export function whatsappTo(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/^\+/, "")}?text=${encodeURIComponent(text)}`;
}
