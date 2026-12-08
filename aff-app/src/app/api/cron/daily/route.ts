import { runCron } from "@/server/cron";
import { reconcileSaspay } from "@/server/money/reconcile";
import { autoReceiveOrders, matureCommissions } from "@/server/orders/jobs";

/**
 * Cron quotidien unique (plan Vercel gratuit : crons limités) : enchaîne réception automatique,
 * validation des commissions et réconciliation SasPay. Chaque tâche reste appelable seule.
 */
export function GET(request: Request) {
  return runCron(request, async () => {
    const reports = [await autoReceiveOrders(), await matureCommissions(), await reconcileSaspay()];
    return {
      processed: reports.reduce((n, r) => n + r.processed, 0),
      failed: reports.reduce((n, r) => n + r.failed, 0),
      shopSlugs: [...new Set(reports.flatMap((r) => r.shopSlugs))],
    };
  });
}
