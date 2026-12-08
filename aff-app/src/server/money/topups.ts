import "server-only";
import { addHours } from "date-fns";
import { SASPAY_NETWORKS } from "@/config/saspay";
import { env } from "@/lib/env";
import { COUNTRIES } from "@/lib/phone";
import { feeChargeMode } from "@/lib/payout-rules";
import { fromSaspayAmount } from "@/lib/saspay-rules";
import { newConfirmToken } from "@/lib/codes";
import { db } from "@/server/db";
import { MONEY_TX, postTopup } from "@/server/ledger";
import { createCheckoutSession, getCheckoutStatus, SaspayError, verifyPayment } from "@/server/saspay/client";
import { getSettings } from "@/server/settings";

/**
 * Recharges du portefeuille boutique : Payment PENDING → page SasPay → crédit UNIQUEMENT après
 * vérification serveur auprès de l'API SasPay (déclenchée par le webhook ou la réconciliation).
 * Le retour navigateur n'accorde jamais de crédit.
 */

export class TopupError extends Error {
  constructor(readonly code: "not_configured" | "below_min" | "above_max" | "no_email" | "provider") {
    super(code);
    this.name = "TopupError";
  }
}

function countryOf(phone: string | null): string | undefined {
  return phone ? COUNTRIES.find((c) => phone.startsWith(`+${c.dial}`))?.code : undefined;
}

export async function startTopup(input: {
  profileId: string;
  amount: number;
  email: string | null;
  name: string;
  phone: string | null;
}): Promise<string> {
  const settings = await getSettings();
  if (!env().SASPAY_SECRET_KEY) throw new TopupError("not_configured");
  if (!input.email) throw new TopupError("no_email");
  const currency = env().APP_CURRENCY;
  const country = countryOf(input.phone);
  const payment = await db.payment.create({
    data: { profileId: input.profileId, amount: input.amount, currency, idempotencyKey: `topup:${newConfirmToken()}` },
  });
  const returnUrl = new URL(`/boutique/portefeuille?paiement=${payment.id}`, env().NEXT_PUBLIC_APP_URL).toString();
  try {
    const session = await createCheckoutSession({
      amount: input.amount,
      currency,
      customerEmail: input.email,
      customerName: input.name,
      customerPhone: input.phone ?? undefined,
      country: country && SASPAY_NETWORKS[country]?.currency === currency ? country : undefined,
      description: `Recharge du portefeuille Affiliator`,
      returnUrl,
      metadata: { paymentId: payment.id },
      feeChargeMode: feeChargeMode("topup", settings.saspayFeesPaidBy),
      expiresAt: addHours(new Date(), 24),
    });
    if (!session.id || !session.checkout_url) throw new SaspayError(502, "bad_response", "Session sans URL");
    await db.payment.update({
      where: { id: payment.id },
      data: { providerRef: session.id, checkoutUrl: session.checkout_url },
    });
    return session.checkout_url;
  } catch (error) {
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", failureReason: error instanceof SaspayError ? error.code : "error" },
    });
    console.error("startTopup", error);
    throw new TopupError("provider");
  }
}

export type ReconcileResult = "credited" | "pending" | "failed" | "skipped";

/**
 * Vérifie une recharge auprès de SasPay et la crédite si (et seulement si) la session est payée,
 * la transaction en SUCCESS, entrante, du bon montant et de la bonne devise. Idempotent.
 */
export async function reconcilePayment(paymentId: string): Promise<ReconcileResult> {
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.status !== "PENDING" || !payment.providerRef) return "skipped";

  const session = await getCheckoutStatus(payment.providerRef);
  if (session.status === "EXPIRED" || session.status === "CANCELLED" || session.transaction_status === "FAILED") {
    await db.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "FAILED", failureReason: `session_${session.status.toLowerCase()}` },
    });
    return "failed";
  }
  if (!session.transaction_id || session.transaction_status !== "SUCCESS") return "pending";

  const transaction = await verifyPayment(session.transaction_id);
  if (transaction.status !== "SUCCESS") return transaction.status === "PENDING" ? "pending" : "failed";
  const amount = fromSaspayAmount(transaction.requested_amount);
  const inbound = !transaction.flow_direction || transaction.flow_direction === "INBOUND";
  if (amount !== payment.amount || transaction.currency !== payment.currency || !inbound) {
    // Incohérence : rien n'est crédité, l'admin tranche (journal d'erreur + motif).
    await db.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { failureReason: `mismatch:${transaction.requested_amount} ${transaction.currency}` },
    });
    console.error("reconcilePayment: montant ou devise incohérents", payment.id, transaction);
    return "pending";
  }

  return db.$transaction(async (tx) => {
    const moved = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "SUCCEEDED", providerTxId: transaction.id, failureReason: null },
    });
    if (moved.count !== 1) return "skipped" as const;
    await postTopup(tx, { paymentId: payment.id, profileId: payment.profileId, amount: payment.amount });
    return "credited" as const;
  }, MONEY_TX);
}

/** Recharge correspondant à une transaction SasPay (webhook) : par id connu, sinon via les sessions en attente. */
export async function findPaymentForTransaction(transactionId: string): Promise<string | null> {
  const known = await db.payment.findUnique({ where: { providerTxId: transactionId }, select: { id: true } });
  if (known) return known.id;
  const pending = await db.payment.findMany({
    where: { status: "PENDING", providerRef: { not: null }, createdAt: { gte: addHours(new Date(), -72) } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, providerRef: true },
  });
  for (const p of pending) {
    try {
      const s = await getCheckoutStatus(p.providerRef!);
      if (s.transaction_id === transactionId) return p.id;
    } catch (error) {
      console.error("findPaymentForTransaction", p.id, error);
    }
  }
  return null;
}
