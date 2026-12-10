/**
 * Opérateurs mobile money SasPay par pays (codes de https://docs.saspay.me, section réseaux),
 * limités aux pays pris en charge par l'application (src/lib/phone.ts). Opérateurs marqués
 * inactifs dans la doc exclus. TODO : confirmer avec SasPay les opérateurs ouverts aux retraits.
 */
export const SASPAY_NETWORKS: Record<string, { currency: "XOF" | "XAF"; networks: { code: string; label: string }[] }> = {
  TG: { currency: "XOF", networks: [{ code: "togocel", label: "Mixx by Yas (Togocel)" }, { code: "moov_tg", label: "Moov Money" }] },
  BJ: {
    currency: "XOF",
    networks: [
      { code: "mtn_bj", label: "MTN MoMo" },
      { code: "moov_bj", label: "Moov Money" },
      { code: "celtiis_bj", label: "Celtiis Cash" },
    ],
  },
  BF: { currency: "XOF", networks: [{ code: "orange_bf", label: "Orange Money" }, { code: "moov_bf", label: "Moov Money" }] },
  CI: {
    currency: "XOF",
    networks: [
      { code: "orange_ci", label: "Orange Money" },
      { code: "mtn_ci", label: "MTN MoMo" },
      { code: "moov_ci", label: "Moov Money" },
      { code: "wave_ci", label: "Wave" },
    ],
  },
  ML: {
    currency: "XOF",
    networks: [
      { code: "orange_ml", label: "Orange Money" },
      { code: "moov_ml", label: "Moov Money" },
      { code: "mobi_cash_ml", label: "Mobicash" },
    ],
  },
  NE: { currency: "XOF", networks: [{ code: "airtel_ne", label: "Airtel Money" }] },
  SN: {
    currency: "XOF",
    networks: [
      { code: "orange_sn", label: "Orange Money" },
      { code: "wave_sn", label: "Wave" },
      { code: "freemoney_sn", label: "Free Money" },
      { code: "wizall_sn", label: "Wizall" },
    ],
  },
  CM: { currency: "XAF", networks: [{ code: "mtn_cm", label: "MTN MoMo" }, { code: "orange_cm", label: "Orange Money" }] },
};

export function networksFor(country: string) {
  return SASPAY_NETWORKS[country]?.networks ?? [];
}

export function isNetworkOf(country: string, code: string): boolean {
  return networksFor(country).some((n) => n.code === code);
}

/** Montants rapides proposés pour une recharge boutique. */
export const TOPUP_PRESETS = [2500, 5000, 10000, 25000, 50000] as const;
/** Plafond d'une recharge (garde-fou de saisie, pas une limite SasPay documentée). */
export const MAX_TOPUP = 5_000_000;
/** Durée de validité d'un code SMS (minutes) et nombre d'essais. */
export const PHONE_CODE_TTL_MINUTES = 10;
export const PHONE_CODE_MAX_ATTEMPTS = 5;
