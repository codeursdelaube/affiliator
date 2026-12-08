/** Transitions autorisées d'une adhésion à un programme, décidées par la boutique. */
export type MembershipState = "PENDING" | "ACCEPTED" | "REJECTED" | "EXCLUDED";
export type MembershipDecision = "accept" | "reject" | "exclude" | "reinstate";

const TRANSITIONS: Record<MembershipDecision, { from: MembershipState[]; to: MembershipState }> = {
  accept: { from: ["PENDING", "REJECTED"], to: "ACCEPTED" },
  reject: { from: ["PENDING"], to: "REJECTED" },
  exclude: { from: ["ACCEPTED", "PENDING"], to: "EXCLUDED" },
  reinstate: { from: ["EXCLUDED"], to: "ACCEPTED" },
};

/** Nouveau statut, ou null si la décision n'est pas permise depuis l'état actuel. */
export function nextMembershipStatus(current: MembershipState, decision: MembershipDecision): MembershipState | null {
  const rule = TRANSITIONS[decision];
  return rule.from.includes(current) ? rule.to : null;
}
