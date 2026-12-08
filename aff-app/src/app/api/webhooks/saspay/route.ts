import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { env } from "@/lib/env";
import { verifyWebhookSignature, webhookEventKey } from "@/lib/saspay-rules";
import { db } from "@/server/db";
import { reconcilePayout } from "@/server/money/payouts";
import { findPaymentForTransaction, reconcilePayment } from "@/server/money/topups";

/**
 * Webhook SasPay (https://docs.saspay.me/api-reference/webhooks) :
 * corps brut → signature HMAC (X-Webhook-Signature) → horodatage < 5 min (X-Webhook-Timestamp) →
 * stockage WebhookEvent AVANT traitement → ignoré si déjà traité → traitement → 200 (500 ⇒ SasPay relance).
 * Le contenu du webhook n'est qu'un signal : chaque crédit ou débit est confirmé par l'API SasPay.
 */
export async function POST(request: Request) {
  const secret = env().SASPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const rawBody = await request.text();
  if (rawBody.length > 100_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const check = verifyWebhookSignature({
    rawBody,
    timestamp: request.headers.get("x-webhook-timestamp"),
    signature: request.headers.get("x-webhook-signature"),
    secret,
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  if (!check.ok) return NextResponse.json({ error: check.reason }, { status: 401 });

  let body: { event?: unknown; data?: Record<string, unknown> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const event = typeof body.event === "string" ? body.event.slice(0, 64) : "unknown";
  const data = body.data && typeof body.data === "object" ? body.data : {};
  const eventId = webhookEventKey(event, data);

  // Stockage avant traitement (dédoublonné par événement + transaction + statut).
  let stored: { id: string; processedAt: Date | null };
  try {
    stored = eventId
      ? await db.webhookEvent.upsert({
          where: { eventId },
          create: { eventId, type: event, payload: body as Prisma.InputJsonValue, signatureOk: true },
          update: {},
          select: { id: true, processedAt: true },
        })
      : await db.webhookEvent.create({
          data: { type: event, payload: body as Prisma.InputJsonValue, signatureOk: true },
          select: { id: true, processedAt: true },
        });
  } catch (error) {
    console.error("webhook saspay: stockage", error);
    return NextResponse.json({ error: "storage" }, { status: 500 });
  }
  if (stored.processedAt) return NextResponse.json({ ok: true, duplicate: true });

  try {
    if (event.startsWith("transaction.") && typeof data.id === "string") {
      const payout = await db.payout.findUnique({ where: { providerRef: data.id }, select: { id: true } });
      if (payout) {
        await reconcilePayout(payout.id);
      } else {
        const paymentId = await findPaymentForTransaction(data.id);
        if (paymentId) await reconcilePayment(paymentId);
      }
    }
    // Autres événements (settlement.*, wallet_transfer.*, webhook.test) : stockés, sans action.
    await db.webhookEvent.update({ where: { id: stored.id }, data: { processedAt: new Date(), error: null } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("webhook saspay: traitement", error);
    await db.webhookEvent
      .update({ where: { id: stored.id }, data: { error: String(error).slice(0, 500) } })
      .catch(() => undefined);
    return NextResponse.json({ error: "processing" }, { status: 500 });
  }
}
