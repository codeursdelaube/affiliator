/**
 * Calcul des commissions (section 6.3 du cahier des charges) — fonction pure, entiers FCFA.
 * PERCENT : c = floor(prix unitaire × quantité × taux / 100) ; FIXED : c = montant × quantité.
 * Part plateforme f = ceil(c × platformRateBps / 10000), payée EN PLUS par la boutique.
 */
export type CommissionRule = { type: "PERCENT" | "FIXED"; value: number };

export type CommissionAmounts = {
  affiliateAmount: number; // c
  platformFee: number; // f
  total: number; // c + f, bloqué sur le portefeuille de la boutique
};

function assertInt(name: string, n: number, min: number) {
  if (!Number.isSafeInteger(n) || n < min) throw new RangeError(`${name} invalide : ${n}`);
}

export function computeCommission(
  rule: CommissionRule,
  unitPrice: number,
  quantity: number,
  platformRateBps: number,
): CommissionAmounts {
  assertInt("unitPrice", unitPrice, 1);
  assertInt("quantity", quantity, 1);
  assertInt("platformRateBps", platformRateBps, 0);
  assertInt("value", rule.value, 1);
  if (rule.type === "PERCENT" && rule.value > 100) throw new RangeError("Taux supérieur à 100 %");

  const affiliateAmount =
    rule.type === "PERCENT"
      ? Math.floor((unitPrice * quantity * rule.value) / 100)
      : rule.value * quantity;
  const platformFee = Math.ceil((affiliateAmount * platformRateBps) / 10000);
  return { affiliateAmount, platformFee, total: affiliateAmount + platformFee };
}

/** Libellé court d'une règle : « 12 % » ou « 2 500 FCFA ». */
export function ruleLabel(rule: CommissionRule, formatFcfa: (n: number) => string): string {
  return rule.type === "PERCENT" ? `${rule.value} %` : formatFcfa(rule.value);
}
