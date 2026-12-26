import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { accountId, InsufficientFundsError, MONEY_TX, postTransaction } from "@/server/ledger";
import { audit } from "./audit";
import { AdminError } from "./disputes";

export class AdjustmentError extends Error {
  constructor(readonly code: "not_found" | "insufficient_funds") {
    super(code);
    this.name = "AdjustmentError";
  }
}

/**
 * Ajustement manuel du solde disponible d'une boutique (ex. retrait ou correction effectué
 * directement dans le dashboard SasPay). Contrepartie : SASPAY_EXTERNAL.
 * Tracé dans AuditLog dans la même transaction.
 */
export async function adjustShopBalance(input: {
  adminId: string;
  shopId: string;
  direction: "credit" | "debit";
  amount: number;
  reason: string;
}): Promise<string> {
  return db.$transaction(async (tx) => {
    const shop = await tx.shop.findUnique({
      where: { id: input.shopId },
      select: { id: true, name: true, slug: true, ownerId: true },
    });
    if (!shop) throw new AdminError("not_found");

    const shopAvailId = await accountId(tx, "SHOP_AVAILABLE", shop.ownerId);
    const extId = await accountId(tx, "SASPAY_EXTERNAL", null);
    const signed = input.direction === "credit" ? input.amount : -input.amount;

    try {
      await postTransaction(tx, {
        type: "ADJUSTMENT",
        idempotencyKey: `adjust:${randomUUID()}`,
        memo: input.reason,
        lines: [
          { accountId: shopAvailId, amount: signed },
          { accountId: extId, amount: -signed },
        ],
      });
    } catch (error) {
      if (error instanceof InsufficientFundsError) throw new AdjustmentError("insufficient_funds");
      throw error;
    }

    await audit(
      input.adminId,
      "ledger.adjust",
      `shop:${shop.slug}`,
      { shopId: shop.id, direction: input.direction, amount: input.amount, reason: input.reason },
      tx,
    );
    return shop.slug;
  }, MONEY_TX);
}
