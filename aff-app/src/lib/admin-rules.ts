import { z } from "zod";
import { DEFAULT_SETTINGS, type SettingKey } from "@/config/settings";
import type { CommissionStatus, DisputeStatus, OrderStatus, Role } from "@/generated/prisma/client";

/** Règles pures de l'administration (testées dans tests/unit/admin-rules.test.ts). */

// ---------------------------------------------------------------------------
// Paramètres de la plateforme
// ---------------------------------------------------------------------------

/** Entier saisi dans un formulaire : « 5 000 » ou « 5000 » ⇒ 5000. */
const intField = (min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[\s  ]/g, "") : v),
    z.string().regex(/^\d{1,9}$/).transform(Number).pipe(z.number().int().min(min).max(max)),
  );

/** Bornes raisonnables : une faute de frappe ne doit pas casser la plateforme. */
export const SETTING_BOUNDS = {
  platformRateBps: [0, 5000], // 0 à 50 % de la commission
  minTopup: [500, 1_000_000],
  minPayout: [500, 1_000_000],
  defaultValidationDays: [0, 60],
  autoReceiveHours: [24, 336],
  shopLowBalanceAlert: [0, 1_000_000],
  maxOrdersPerCustomerPerDay: [1, 100],
} as const satisfies Partial<Record<SettingKey, readonly [number, number]>>;

export const settingsSchema = z.object({
  platformRateBps: intField(...SETTING_BOUNDS.platformRateBps),
  minTopup: intField(...SETTING_BOUNDS.minTopup),
  minPayout: intField(...SETTING_BOUNDS.minPayout),
  defaultValidationDays: intField(...SETTING_BOUNDS.defaultValidationDays),
  autoReceiveHours: intField(...SETTING_BOUNDS.autoReceiveHours),
  shopLowBalanceAlert: intField(...SETTING_BOUNDS.shopLowBalanceAlert),
  maxOrdersPerCustomerPerDay: intField(...SETTING_BOUNDS.maxOrdersPerCustomerPerDay),
  saspayFeesPaidBy: z.enum(["PLATFORM", "SHOP", "AFFILIATE"]),
});

export type SettingsInput = z.infer<typeof settingsSchema>;

/** Clés réellement modifiées (pour l'écriture et le journal d'audit). */
export function changedSettings(
  current: Record<SettingKey, unknown>,
  next: SettingsInput,
): { key: SettingKey; from: unknown; to: unknown }[] {
  return (Object.keys(DEFAULT_SETTINGS) as SettingKey[])
    .filter((key) => current[key] !== next[key])
    .map((key) => ({ key, from: current[key], to: next[key] }));
}

// ---------------------------------------------------------------------------
// Litiges
// ---------------------------------------------------------------------------

export type DisputeOutcome = "affiliate" | "shop";

/**
 * Décision de l'admin sur une commande contestée :
 * - « affiliate » : la vente est bonne ⇒ commande VALIDATED, commission AVAILABLE (écriture VALIDATE) ;
 * - « shop » : la vente n'a pas eu lieu ⇒ commande CANCELLED, commission RELEASED (écriture RELEASE).
 */
export function disputeTransition(outcome: DisputeOutcome): {
  dispute: DisputeStatus;
  order: OrderStatus;
  commission: CommissionStatus;
  ledger: "validate" | "release";
} {
  return outcome === "affiliate"
    ? { dispute: "RESOLVED_AFFILIATE", order: "VALIDATED", commission: "AVAILABLE", ledger: "validate" }
    : { dispute: "RESOLVED_SHOP", order: "CANCELLED", commission: "RELEASED", ledger: "release" };
}

// ---------------------------------------------------------------------------
// Comptes
// ---------------------------------------------------------------------------

/** Un admin ne se suspend pas lui-même et ne touche pas aux autres admins. */
export function canModerateProfile(actorId: string, target: { id: string; roles: readonly Role[] }): boolean {
  return actorId !== target.id && !target.roles.includes("ADMIN");
}

// ---------------------------------------------------------------------------
// Grand livre
// ---------------------------------------------------------------------------

/** Santé du grand livre : somme des lignes = 0 et chaque solde = somme de ses lignes. */
export function ledgerHealth(input: {
  sum: number;
  accounts: { id: string; balance: number }[];
  lineSums: { accountId: string; sum: number }[];
}): { balanced: boolean; sum: number; mismatches: string[] } {
  const byAccount = new Map(input.lineSums.map((l) => [l.accountId, l.sum]));
  const mismatches = input.accounts.filter((a) => a.balance !== (byAccount.get(a.id) ?? 0)).map((a) => a.id);
  return { balanced: input.sum === 0 && mismatches.length === 0, sum: input.sum, mismatches };
}

// ---------------------------------------------------------------------------
// Export CSV
// ---------------------------------------------------------------------------

/**
 * CSV (séparateur « ; », lisible par Excel en français) avec échappement des guillemets.
 * Une cellule texte qui commence par = + - @ est préfixée d'une apostrophe (injection de formule).
 */
export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  const cell = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return String(v);
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------
// Signaux anti-fraude
// ---------------------------------------------------------------------------

export const FRAUD_RULES = {
  windowDays: 7,
  /** Affilié : beaucoup de clics humains, aucune commande. */
  clicksWithoutOrders: 150,
  /** Même numéro client : beaucoup de commandes sur la période. */
  ordersPerPhone: 6,
  /** Boutique : part de commandes annulées après confirmation. */
  cancelRate: 0.5,
  cancelMinOrders: 5,
} as const;

/** Taux d'annulation d'une boutique suspect (assez de commandes pour juger). */
export function suspiciousCancelRate(confirmed: number, cancelledAfterConfirm: number): boolean {
  return confirmed >= FRAUD_RULES.cancelMinOrders && cancelledAfterConfirm / confirmed >= FRAUD_RULES.cancelRate;
}

