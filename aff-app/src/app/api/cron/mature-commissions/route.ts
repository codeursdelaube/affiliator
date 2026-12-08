import { runCron } from "@/server/cron";
import { matureCommissions } from "@/server/orders/jobs";

/** Cron : commissions arrivées à échéance ⇒ disponibles pour l'affilié (écriture VALIDATE). */
export function GET(request: Request) {
  return runCron(request, () => matureCommissions());
}
