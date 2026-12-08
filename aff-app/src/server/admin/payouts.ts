import "server-only";
import { approvePayout, failPayout } from "@/server/money/payouts";
import { db } from "@/server/db";
import { audit } from "./audit";
import { AdminError } from "./disputes";

/** Retraits en attente de validation (numéro non vérifié), le plus ancien d'abord. */
export async function getPayoutsToReview() {
  const rows = await db.payout.findMany({
    where: { status: "AWAITING_REVIEW" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      amount: true,
      phone: true,
      method: true,
      createdAt: true,
      profile: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          city: true,
          createdAt: true,
          payoutPhoneChangedAt: true,
          _count: { select: { commissions: { where: { status: "AVAILABLE" } } } },
        },
      },
    },
  });
  return rows;
}

/** Valider : le numéro devient vérifié et le retrait part chez SasPay. */
export async function approvePayoutReview(adminId: string, payoutId: string): Promise<void> {
  const ok = await approvePayout(adminId, payoutId, (tx) => audit(adminId, "payout.approve", `payout:${payoutId}`, undefined, tx));
  if (!ok) throw new AdminError("conflict");
}

/** Refuser : l'argent revient sur le solde de l'affilié (écriture PAYOUT_FAIL). */
export async function rejectPayoutReview(adminId: string, payoutId: string, reason: string): Promise<void> {
  const ok = await failPayout(payoutId, `refus_admin: ${reason}`, {
    adminId,
    audit: (tx) => audit(adminId, "payout.reject", `payout:${payoutId}`, { reason }, tx),
  });
  if (!ok) throw new AdminError("conflict");
}
