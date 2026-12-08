import "server-only";
import { db } from "@/server/db";
import type { JobReport } from "@/server/orders/jobs";
import { reconcilePayout } from "@/server/money/payouts";
import { reconcilePayment } from "@/server/money/topups";

/**
 * Réconciliation SasPay (filet de sécurité si un webhook est perdu) : recharges en attente et
 * retraits non terminés, vérifiés un par un auprès de l'API. Rien n'est crédité sans vérification.
 */
export async function reconcileSaspay(): Promise<JobReport> {
  const report: JobReport = { processed: 0, failed: 0, shopSlugs: [] };
  const [payments, payouts] = await Promise.all([
    db.payment.findMany({
      where: { status: "PENDING", providerRef: { not: null }, createdAt: { lte: new Date(Date.now() - 5 * 60_000) } },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true },
    }),
    db.payout.findMany({
      where: { status: { in: ["PENDING", "PROCESSING"] }, updatedAt: { lte: new Date(Date.now() - 5 * 60_000) } },
      orderBy: { updatedAt: "asc" },
      take: 100,
      select: { id: true },
    }),
  ]);
  for (const p of payments) {
    try {
      if ((await reconcilePayment(p.id)) !== "pending") report.processed++;
    } catch (error) {
      report.failed++;
      console.error("reconcilePayment", p.id, error);
    }
  }
  for (const p of payouts) {
    try {
      if ((await reconcilePayout(p.id)) !== "pending") report.processed++;
    } catch (error) {
      report.failed++;
      console.error("reconcilePayout", p.id, error);
    }
  }
  return report;
}
