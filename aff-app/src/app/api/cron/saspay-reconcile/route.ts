import { runCron } from "@/server/cron";
import { reconcileSaspay } from "@/server/money/reconcile";

/** Cron : recharges et retraits SasPay non terminés, vérifiés auprès de l'API. */
export function GET(request: Request) {
  return runCron(request, () => reconcileSaspay());
}
