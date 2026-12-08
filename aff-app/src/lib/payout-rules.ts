/**
 * Conditions d'un retrait (section 7), pures et testées :
 * montant entier ≥ minimum et ≤ solde, un seul retrait en cours, numéro de retrait inchangé depuis
 * 48 h, 18 ans révolus. Un numéro non vérifié (SMS ou WhatsApp) ne bloque pas : le retrait attend
 * la validation d'un admin (`payoutNeedsReview`).
 */
export type PayoutBlock =
  | "amount_invalid"
  | "below_min"
  | "above_balance"
  | "open_payout"
  | "no_phone"
  | "phone_cooldown"
  | "no_birthdate"
  | "underage";

export function ageOn(birthDate: Date, now: Date): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const m = now.getUTCMonth() - birthDate.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birthDate.getUTCDate())) age--;
  return age;
}

export function payoutBlock(input: {
  amount: number;
  available: number;
  minPayout: number;
  hasOpenPayout: boolean;
  payoutPhone: string | null;
  payoutPhoneChangedAt: Date | null;
  birthDate: Date | null;
  now: Date;
  cooldownHours: number;
  minAge: number;
}): PayoutBlock | null {
  const i = input;
  if (!i.payoutPhone) return "no_phone";
  if (i.payoutPhoneChangedAt && i.now.getTime() - i.payoutPhoneChangedAt.getTime() < i.cooldownHours * 3600_000) {
    return "phone_cooldown";
  }
  if (!i.birthDate) return "no_birthdate";
  if (ageOn(i.birthDate, i.now) < i.minAge) return "underage";
  if (i.hasOpenPayout) return "open_payout";
  if (!Number.isSafeInteger(i.amount) || i.amount <= 0) return "amount_invalid";
  if (i.amount < i.minPayout) return "below_min";
  if (i.amount > i.available) return "above_balance";
  return null;
}

/** Numéro de retrait jamais vérifié (ou changé depuis) : un admin valide le retrait avant l'envoi. */
export function payoutNeedsReview(payoutPhoneVerifiedAt: Date | null): boolean {
  return payoutPhoneVerifiedAt === null;
}

/** Qui paie les frais SasPay → mode de frais à demander (`fee_charge_mode`). */
export function feeChargeMode(
  flow: "topup" | "payout",
  paidBy: "PLATFORM" | "SHOP" | "AFFILIATE",
): "ADD_ON" | "DEDUCTED" {
  // Recharge : ADD_ON = frais ajoutés au montant payé par la boutique ; sinon déduits de ce que reçoit la plateforme.
  if (flow === "topup") return paidBy === "SHOP" ? "ADD_ON" : "DEDUCTED";
  // Retrait : DEDUCTED = frais retenus sur ce que reçoit l'affilié ; sinon ajoutés au débit du compte marchand.
  return paidBy === "AFFILIATE" ? "DEDUCTED" : "ADD_ON";
}
