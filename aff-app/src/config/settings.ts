/**
 * Valeurs de départ des paramètres (table Setting, modifiables par l'admin).
 * Source de vérité en base : ces valeurs servent de repli et au seed.
 */
export const DEFAULT_SETTINGS = {
  platformRateBps: 1000, // 10 % de la commission
  minTopup: 2500,
  minPayout: 2000,
  defaultValidationDays: 7,
  autoReceiveHours: 72,
  shopLowBalanceAlert: 2000,
  maxOrdersPerCustomerPerDay: 5,
  // TODO: à confirmer avec SasPay — qui paie les frais d'encaissement et de versement
  saspayFeesPaidBy: "PLATFORM" as "PLATFORM" | "SHOP" | "AFFILIATE",
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;

export const APP_NAME = "Affiliator";

/**
 * Domaine public de l'application, affiché devant les liens courts : affiliator-tg.vercel.app/p/k7Qx2mWa.
 * Doit correspondre à NEXT_PUBLIC_APP_URL en production (https://affiliator-tg.vercel.app).
 * TODO : passer à affiliator-tg.com quand le domaine sera acheté et branché sur Vercel.
 */
export const APP_DOMAIN = "affiliator-tg.vercel.app";

/** Cookie d'attribution posé par /p/[code] (id du dernier lien ouvert). */
export const ATTRIBUTION_COOKIE = "aff";
/** Durée de vie du cookie d'attribution `aff` (jours). */
export const ATTRIBUTION_COOKIE_DAYS = 30;
/** Fenêtre de déduplication des clics (heures). */
export const CLICK_DEDUP_HOURS = 24;
/** Délai après changement du numéro de retrait (heures). */
export const PAYOUT_PHONE_COOLDOWN_HOURS = 48;
/** Âge minimum pour retirer de l'argent. */
export const MIN_PAYOUT_AGE = 18;

export const PRODUCT_CATEGORIES = [
  { slug: "mode", label: "Mode & vêtements", icon: "Shirt" },
  { slug: "beaute", label: "Beauté & soins", icon: "Sparkles" },
  { slug: "telephones", label: "Téléphones", icon: "Smartphone" },
  { slug: "electronique", label: "Électronique", icon: "Headphones" },
  { slug: "accessoires", label: "Accessoires", icon: "Watch" },
  { slug: "chaussures", label: "Chaussures", icon: "Footprints" },
  { slug: "maison", label: "Maison", icon: "Sofa" },
  { slug: "alimentation", label: "Alimentation", icon: "ShoppingBasket" },
] as const;

export type CategorySlug = (typeof PRODUCT_CATEGORIES)[number]["slug"];

/** Nombre maximum de photos par produit. */
export const MAX_PRODUCT_IMAGES = 6;
