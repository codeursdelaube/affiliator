/**
 * Note de confiance d'une boutique, visible par les affiliés (section 8) :
 * % de commandes validées, délai moyen de confirmation, nombre de litiges.
 */
export type TrustStats = {
  validated: number; // commandes VALIDATED
  closed: number; // commandes terminées : VALIDATED + CANCELLED + DISPUTED
  disputes: number;
  avgConfirmHours: number | null; // délai moyen création → confirmation
};

export type TrustSummary = {
  /** % de commandes validées, ou null tant qu'il y a trop peu de commandes. */
  validatedRate: number | null;
  avgConfirmHours: number | null;
  disputes: number;
  isNew: boolean;
};

/** En dessous de ce nombre de commandes terminées, la boutique est « nouvelle » (pas de %). */
export const TRUST_MIN_ORDERS = 3;

export function trustSummary(s: TrustStats): TrustSummary {
  const isNew = s.closed < TRUST_MIN_ORDERS;
  return {
    validatedRate: isNew ? null : Math.round((s.validated / s.closed) * 100),
    avgConfirmHours: s.avgConfirmHours === null ? null : Math.round(s.avgConfirmHours * 10) / 10,
    disputes: s.disputes,
    isNew,
  };
}

/** « 2 h », « 35 min », « 1,5 j ». */
export function formatDelay(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours)} h`;
  return `${(Math.round((hours / 24) * 10) / 10).toString().replace(".", ",")} j`;
}
