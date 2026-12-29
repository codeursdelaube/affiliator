import "server-only";
import { db } from "@/server/db";
import { MONEY_TX, validateCommission } from "@/server/ledger";
import { markReceived } from "@/server/orders/service";
import { getSettings } from "@/server/settings";

/**
 * Tâches planifiées (crons) du cycle des commandes. Chaque élément est traité dans sa propre
 * transaction, avec des transitions conditionnelles : une tâche relancée, ou deux exécutions
 * simultanées, ne font jamais deux fois la même chose (idempotence du grand livre en plus).
 */

const BATCH = 200;

export type JobReport = { processed: number; failed: number; shopSlugs: string[] };

/** Livrées depuis plus de `autoReceiveHours` sans contestation ⇒ reçues. */
export async function autoReceiveOrders(now = new Date()): Promise<JobReport> {
  const { autoReceiveHours } = await getSettings();
  const before = new Date(now.getTime() - autoReceiveHours * 3600 * 1000);
  const due = await db.order.findMany({
    where: { status: "DELIVERED", deliveredAt: { lte: before } },
    orderBy: { deliveredAt: "asc" },
    take: BATCH,
    select: { id: true, shop: { select: { slug: true } } },
  });
  const report: JobReport = { processed: 0, failed: 0, shopSlugs: [] };
  for (const order of due) {
    try {
      if (await markReceived(order.id)) {
        report.processed++;
        report.shopSlugs.push(order.shop.slug);
      }
    } catch (error) {
      report.failed++;
      console.error("autoReceiveOrders", order.id, error);
    }
  }
  report.shopSlugs = [...new Set(report.shopSlugs)];
  return report;
}

/**
 * Commissions arrivées à échéance (`maturesAt` atteint, commande reçue, aucun litige) :
 * commande VALIDATED, commission AVAILABLE, et au grand livre
 * SHOP_LOCKED −(c+f), AFFILIATE_AVAILABLE +c, PLATFORM_REVENUE +f.
 */
export async function matureCommissions(now = new Date()): Promise<JobReport> {
  const due = await db.commission.findMany({
    where: { status: "MATURING", maturesAt: { lte: now }, order: { status: "RECEIVED" } },
    orderBy: { maturesAt: "asc" },
    take: BATCH,
    select: { id: true, orderId: true },
  });
  const report: JobReport = { processed: 0, failed: 0, shopSlugs: [] };
  for (const item of due) {
    try {
      const slug = await db.$transaction(async (tx) => {
        const order = await tx.order.updateMany({
          where: { id: item.orderId, status: "RECEIVED" },
          data: { status: "VALIDATED" },
        });
        const commission = await tx.commission.updateMany({
          where: { id: item.id, status: "MATURING", maturesAt: { lte: now } },
          data: { status: "AVAILABLE" },
        });
        // Statut changé entre-temps (litige, autre exécution) : on annule tout.
        if (order.count !== 1 || commission.count !== 1) throw new SkipError();
        await tx.orderEvent.create({
          data: { orderId: item.orderId, fromStatus: "RECEIVED", toStatus: "VALIDATED", actorRole: "SYSTEM" },
        });
        const c = await tx.commission.findUniqueOrThrow({
          where: { id: item.id },
          select: {
            affiliateId: true,
            affiliateAmount: true,
            platformFee: true,
            order: { select: { shop: { select: { ownerId: true, slug: true } } } },
          },
        });
        await validateCommission(tx, {
          orderId: item.orderId,
          shopOwnerId: c.order.shop.ownerId,
          affiliateId: c.affiliateId,
          affiliateAmount: c.affiliateAmount,
          platformFee: c.platformFee,
        });
        return c.order.shop.slug;
      }, MONEY_TX);
      report.processed++;
      report.shopSlugs.push(slug);
    } catch (error) {
      if (error instanceof SkipError) continue;
      report.failed++;
      console.error("matureCommissions", item.id, error);
    }
  }
  report.shopSlugs = [...new Set(report.shopSlugs)];
  return report;
}

class SkipError extends Error {}
