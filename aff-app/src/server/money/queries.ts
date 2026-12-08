import "server-only";
import type { LedgerAccountKind } from "@/generated/prisma/client";
import { db } from "@/server/db";

/** Derniers mouvements d'un compte du grand livre (lecture seule), avec la commande concernée. */
export async function getAccountHistory(profileId: string, kind: LedgerAccountKind, take = 30) {
  const account = await db.ledgerAccount.findUnique({
    where: { kind_profileId: { kind, profileId } },
    select: { id: true },
  });
  if (!account) return [];
  const lines = await db.ledgerLine.findMany({
    where: { accountId: account.id },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      amount: true,
      createdAt: true,
      transaction: { select: { type: true, memo: true, orderId: true } },
    },
  });
  const orderIds = [...new Set(lines.map((l) => l.transaction.orderId).filter((x): x is string => !!x))];
  const orders = orderIds.length
    ? await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, number: true } })
    : [];
  return lines.map((l) => ({
    ...l,
    orderNumber: orders.find((o) => o.id === l.transaction.orderId)?.number ?? null,
  }));
}

export async function getShopWallet(profileId: string) {
  const [accounts, payments] = await Promise.all([
    db.ledgerAccount.findMany({
      where: { profileId, kind: { in: ["SHOP_AVAILABLE", "SHOP_LOCKED"] } },
      select: { kind: true, balance: true },
    }),
    db.payment.findMany({
      where: { profileId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, amount: true, status: true, createdAt: true },
    }),
  ]);
  const balance = (k: LedgerAccountKind) => accounts.find((a) => a.kind === k)?.balance ?? 0;
  return { available: balance("SHOP_AVAILABLE"), locked: balance("SHOP_LOCKED"), payments };
}
