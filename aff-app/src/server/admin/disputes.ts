import "server-only";
import { disputeTransition, type DisputeOutcome } from "@/lib/admin-rules";
import { db } from "@/server/db";
import { MONEY_TX, releaseCommission, validateCommission } from "@/server/ledger";
import { audit } from "./audit";

export class AdminError extends Error {
  constructor(public readonly code: "not_found" | "conflict" | "forbidden") {
    super(code);
  }
}

/**
 * Décision sur un litige ouvert (commande DISPUTED, commission FROZEN) :
 * en faveur de l'affilié ⇒ VALIDATE au grand livre ; en faveur de la boutique ⇒ RELEASE.
 * Transitions conditionnelles : une décision déjà prise (autre onglet, autre admin) lève « conflict ».
 * Renvoie le slug de la boutique (cache de la vitrine à invalider).
 */
export async function resolveDispute(
  adminId: string,
  disputeId: string,
  outcome: DisputeOutcome,
  note: string,
): Promise<string> {
  const next = disputeTransition(outcome);
  return db.$transaction(async (tx) => {
    const dispute = await tx.dispute.findUnique({
      where: { id: disputeId },
      select: {
        status: true,
        order: {
          select: {
            id: true,
            number: true,
            shop: { select: { ownerId: true, slug: true } },
            commission: {
              select: { id: true, status: true, affiliateId: true, affiliateAmount: true, platformFee: true },
            },
          },
        },
      },
    });
    if (!dispute) throw new AdminError("not_found");
    const now = new Date();
    const closed = await tx.dispute.updateMany({
      where: { id: disputeId, status: "OPEN" },
      data: { status: next.dispute, resolution: note, resolvedById: adminId, resolvedAt: now },
    });
    if (closed.count !== 1) throw new AdminError("conflict");

    const { order } = dispute;
    const moved = await tx.order.updateMany({
      where: { id: order.id, status: "DISPUTED" },
      data: { status: next.order, ...(next.order === "CANCELLED" ? { cancelledAt: now } : {}) },
    });
    if (moved.count !== 1) throw new AdminError("conflict");
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: "DISPUTED",
        toStatus: next.order,
        actorRole: "ADMIN",
        actorId: adminId,
        reason: note,
      },
    });

    // Commission gelée = argent bloqué chez la boutique : on le valide ou on le rend.
    const c = order.commission;
    if (c && c.status === "FROZEN") {
      await tx.commission.update({ where: { id: c.id }, data: { status: next.commission } });
      const money = {
        orderId: order.id,
        shopOwnerId: order.shop.ownerId,
        affiliateId: c.affiliateId,
        affiliateAmount: c.affiliateAmount,
        platformFee: c.platformFee,
      };
      if (next.ledger === "validate") await validateCommission(tx, money);
      else await releaseCommission(tx, money);
    }
    await audit(adminId, `dispute.${outcome}`, `order:${order.number}`, { disputeId, note }, tx);
    return order.shop.slug;
  }, MONEY_TX);
}
