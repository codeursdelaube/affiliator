import { runCron } from "@/server/cron";
import { autoReceiveOrders } from "@/server/orders/jobs";

/** Cron : commandes livrées sans contestation depuis `autoReceiveHours` ⇒ reçues. */
export function GET(request: Request) {
  return runCron(request, () => autoReceiveOrders());
}
