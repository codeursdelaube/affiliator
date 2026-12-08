import "server-only";
import type { LedgerAccountKind, Prisma } from "@/generated/prisma/client";
import { assertBalanced, netByAccount, type LedgerLineInput } from "@/lib/ledger-rules";

/**
 * Grand livre en partie double. SEUL ce dossier écrit dans LedgerAccount / LedgerTransaction /
 * LedgerLine. Toujours appelé dans une transaction Prisma ouverte par l'appelant (`tx`), qui met
 * à jour dans le même mouvement la commande, la commission, le paiement…
 *
 * Garanties : lignes entières non nulles de somme 0 ; comptes verrouillés (FOR UPDATE, ordre
 * stable pour éviter les interblocages) ; solde mis à jour dans la même transaction ; aucun solde
 * négatif (contrainte CHECK en base, vérifiée aussi ici pour un message clair) ; clé
 * d'idempotence unique : rejouer une opération ne fait rien.
 */

/**
 * Options des transactions Prisma qui touchent l'argent : la base (Supabase, pooler) peut être
 * lente ; mieux vaut attendre que d'abandonner une écriture à mi-chemin (tout est annulé de toute façon).
 */
export const MONEY_TX = { maxWait: 10_000, timeout: 30_000 } as const;

export type LedgerTxType =
  | "TOPUP"
  | "LOCK"
  | "RELEASE"
  | "VALIDATE"
  | "PAYOUT_REQUEST"
  | "PAYOUT_SUCCESS"
  | "PAYOUT_FAIL"
  | "ADJUSTMENT";

export class InsufficientFundsError extends Error {
  constructor(
    readonly accountId: string,
    readonly balance: number,
    readonly needed: number,
  ) {
    super(`Solde insuffisant sur ${accountId} : ${balance} < ${needed}`);
    this.name = "InsufficientFundsError";
  }
}

/** Id d'un compte (créé à zéro au besoin). profileId null = compte plateforme. */
export async function accountId(
  tx: Prisma.TransactionClient,
  kind: LedgerAccountKind,
  profileId: string | null,
): Promise<string> {
  if (profileId === null) {
    const platform = await tx.ledgerAccount.findFirst({ where: { kind, profileId: null }, select: { id: true } });
    if (!platform) throw new Error(`Compte plateforme absent : ${kind}`);
    return platform.id;
  }
  const account = await tx.ledgerAccount.upsert({
    where: { kind_profileId: { kind, profileId } },
    create: { kind, profileId },
    update: {},
    select: { id: true },
  });
  return account.id;
}

/** Solde d'un compte (0 s'il n'existe pas encore). */
export async function getBalance(
  tx: Prisma.TransactionClient,
  kind: LedgerAccountKind,
  profileId: string,
): Promise<number> {
  const account = await tx.ledgerAccount.findUnique({
    where: { kind_profileId: { kind, profileId } },
    select: { balance: true },
  });
  return account?.balance ?? 0;
}

/**
 * Passe une écriture. Retourne false si la clé d'idempotence a déjà été utilisée (rien n'est fait).
 */
export async function postTransaction(
  tx: Prisma.TransactionClient,
  input: {
    type: LedgerTxType;
    idempotencyKey: string;
    lines: LedgerLineInput[];
    orderId?: string;
    paymentId?: string;
    payoutId?: string;
    memo?: string;
  },
): Promise<boolean> {
  assertBalanced(input.lines);

  const already = await tx.ledgerTransaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true },
  });
  if (already) return false;

  const net = netByAccount(input.lines);
  const ids = [...net.keys()].sort();
  const locked = await tx.$queryRaw<{ id: string; kind: LedgerAccountKind; balance: number }[]>`
    SELECT id, kind, balance FROM "LedgerAccount" WHERE id = ANY(${ids}::text[]) ORDER BY id FOR UPDATE`;
  if (locked.length !== ids.length) throw new Error("Grand livre : compte introuvable");

  for (const account of locked) {
    const delta = net.get(account.id) ?? 0;
    if (account.kind !== "SASPAY_EXTERNAL" && account.balance + delta < 0) {
      throw new InsufficientFundsError(account.id, account.balance, -delta);
    }
  }

  await tx.ledgerTransaction.create({
    data: {
      type: input.type,
      idempotencyKey: input.idempotencyKey,
      orderId: input.orderId,
      paymentId: input.paymentId,
      payoutId: input.payoutId,
      memo: input.memo,
      lines: { create: input.lines.map((l) => ({ accountId: l.accountId, amount: l.amount })) },
    },
  });
  for (const [id, delta] of net) {
    if (delta !== 0) await tx.ledgerAccount.update({ where: { id }, data: { balance: { increment: delta } } });
  }
  return true;
}

type CommissionMoney = { orderId: string; shopOwnerId: string; affiliateId: string; affiliateAmount: number; platformFee: number };

/** Confirmation : SHOP_AVAILABLE −(c+f), SHOP_LOCKED +(c+f). Lève InsufficientFundsError. */
export async function lockCommission(tx: Prisma.TransactionClient, c: CommissionMoney): Promise<boolean> {
  const total = c.affiliateAmount + c.platformFee;
  if (total === 0) return false;
  const available = await accountId(tx, "SHOP_AVAILABLE", c.shopOwnerId);
  const locked = await accountId(tx, "SHOP_LOCKED", c.shopOwnerId);
  return postTransaction(tx, {
    type: "LOCK",
    idempotencyKey: `lock:${c.orderId}`,
    orderId: c.orderId,
    lines: [
      { accountId: available, amount: -total },
      { accountId: locked, amount: total },
    ],
  });
}

/** Annulation d'une commission bloquée : SHOP_LOCKED −(c+f), SHOP_AVAILABLE +(c+f). */
export async function releaseCommission(tx: Prisma.TransactionClient, c: CommissionMoney): Promise<boolean> {
  const total = c.affiliateAmount + c.platformFee;
  if (total === 0) return false;
  const available = await accountId(tx, "SHOP_AVAILABLE", c.shopOwnerId);
  const locked = await accountId(tx, "SHOP_LOCKED", c.shopOwnerId);
  return postTransaction(tx, {
    type: "RELEASE",
    idempotencyKey: `release:${c.orderId}`,
    orderId: c.orderId,
    lines: [
      { accountId: locked, amount: -total },
      { accountId: available, amount: total },
    ],
  });
}

/** Validation : SHOP_LOCKED −(c+f), AFFILIATE_AVAILABLE +c, PLATFORM_REVENUE +f. */
export async function validateCommission(tx: Prisma.TransactionClient, c: CommissionMoney): Promise<boolean> {
  const total = c.affiliateAmount + c.platformFee;
  if (total === 0) return false;
  const locked = await accountId(tx, "SHOP_LOCKED", c.shopOwnerId);
  const affiliate = await accountId(tx, "AFFILIATE_AVAILABLE", c.affiliateId);
  const platform = await accountId(tx, "PLATFORM_REVENUE", null);
  const lines: LedgerLineInput[] = [{ accountId: locked, amount: -total }];
  if (c.affiliateAmount > 0) lines.push({ accountId: affiliate, amount: c.affiliateAmount });
  if (c.platformFee > 0) lines.push({ accountId: platform, amount: c.platformFee });
  return postTransaction(tx, {
    type: "VALIDATE",
    idempotencyKey: `validate:${c.orderId}`,
    orderId: c.orderId,
    lines,
  });
}

// ---------------------------------------------------------------------------
// Argent SasPay : recharges boutique et retraits affilié
// ---------------------------------------------------------------------------

/** Recharge confirmée par SasPay : SASPAY_EXTERNAL −m, SHOP_AVAILABLE +m. */
export async function postTopup(
  tx: Prisma.TransactionClient,
  p: { paymentId: string; profileId: string; amount: number },
): Promise<boolean> {
  const external = await accountId(tx, "SASPAY_EXTERNAL", null);
  const available = await accountId(tx, "SHOP_AVAILABLE", p.profileId);
  return postTransaction(tx, {
    type: "TOPUP",
    idempotencyKey: `topup:${p.paymentId}`,
    paymentId: p.paymentId,
    lines: [
      { accountId: external, amount: -p.amount },
      { accountId: available, amount: p.amount },
    ],
  });
}

type PayoutMoney = { payoutId: string; profileId: string; amount: number };

/** Demande de retrait : AFFILIATE_AVAILABLE −m, AFFILIATE_PAYOUT_PENDING +m. Lève InsufficientFundsError. */
export async function postPayoutRequest(tx: Prisma.TransactionClient, p: PayoutMoney): Promise<boolean> {
  const available = await accountId(tx, "AFFILIATE_AVAILABLE", p.profileId);
  const pending = await accountId(tx, "AFFILIATE_PAYOUT_PENDING", p.profileId);
  return postTransaction(tx, {
    type: "PAYOUT_REQUEST",
    idempotencyKey: `payout-request:${p.payoutId}`,
    payoutId: p.payoutId,
    lines: [
      { accountId: available, amount: -p.amount },
      { accountId: pending, amount: p.amount },
    ],
  });
}

/** Retrait versé : AFFILIATE_PAYOUT_PENDING −m, SASPAY_EXTERNAL +m. */
export async function postPayoutSuccess(tx: Prisma.TransactionClient, p: PayoutMoney): Promise<boolean> {
  const pending = await accountId(tx, "AFFILIATE_PAYOUT_PENDING", p.profileId);
  const external = await accountId(tx, "SASPAY_EXTERNAL", null);
  return postTransaction(tx, {
    type: "PAYOUT_SUCCESS",
    idempotencyKey: `payout-success:${p.payoutId}`,
    payoutId: p.payoutId,
    lines: [
      { accountId: pending, amount: -p.amount },
      { accountId: external, amount: p.amount },
    ],
  });
}

/** Retrait échoué : AFFILIATE_PAYOUT_PENDING −m, AFFILIATE_AVAILABLE +m (l'argent revient). */
export async function postPayoutFail(tx: Prisma.TransactionClient, p: PayoutMoney): Promise<boolean> {
  const pending = await accountId(tx, "AFFILIATE_PAYOUT_PENDING", p.profileId);
  const available = await accountId(tx, "AFFILIATE_AVAILABLE", p.profileId);
  return postTransaction(tx, {
    type: "PAYOUT_FAIL",
    idempotencyKey: `payout-fail:${p.payoutId}`,
    payoutId: p.payoutId,
    lines: [
      { accountId: pending, amount: -p.amount },
      { accountId: available, amount: p.amount },
    ],
  });
}
