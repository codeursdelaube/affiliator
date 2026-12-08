import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Recharges et retraits contre la base de dev, avec un FAUX SasPay (fetch simulé, réponses au format
 * documenté sur docs.saspay.me). Aucun appel réseau réel.
 */
vi.hoisted(() => {
  process.env.SASPAY_SECRET_KEY = "sk_test_integration";
  process.env.SASPAY_WEBHOOK_SECRET = "whsec_integration";
  process.env.SASPAY_API_BASE_URL = "https://sandbox-api.saspay.me";
});

const { db } = await import("@/server/db");
const { accountId, postTransaction } = await import("@/server/ledger");
const { startTopup } = await import("@/server/money/topups");
const { failPayout, requestPayout, PayoutError } = await import("@/server/money/payouts");
const { reconcileSaspay } = await import("@/server/money/reconcile");
const { approvePayoutReview, rejectPayoutReview } = await import("@/server/admin/payouts");
const { AdminError } = await import("@/server/admin/disputes");
const { POST: webhook } = await import("@/app/api/webhooks/saspay/route");

// ---------------------------------------------------------------------------
// Faux SasPay
// ---------------------------------------------------------------------------
type Session = { status: string; transaction_id: string | null; transaction_status: string | null; amount: string };
const sessions = new Map<string, Session>();
const transactions = new Map<string, { status: string; requested_amount: string; flow: string }>();
const idempotency = new Map<string, string>();
let seq = 0;
/** Préfixe propre à l'exécution : la base de dev garde les identifiants des exécutions précédentes. */
const run = `t${Date.now().toString(36)}`;
const ok = (data: unknown, code = 200) =>
  new Response(JSON.stringify({ success: true, data, code }), { status: code, headers: { "content-type": "application/json" } });

const realFetch = globalThis.fetch;
vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.hostname !== "sandbox-api.saspay.me") return realFetch(input, init);
  expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk_test_integration");
  const path = url.pathname.replace(/^\/api\/v1/, "");
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (init?.method === "POST" && path === "/checkout-sessions/") {
    const id = `sess_${run}_${++seq}`;
    sessions.set(id, { status: "PENDING", transaction_id: null, transaction_status: null, amount: body.amount });
    return ok({ id, slug: id, checkout_url: `https://sandbox-checkout.saspay.me/checkout/${id}`, status: "PENDING" }, 201);
  }
  let m = /^\/checkout-sessions\/([^/]+)\/status\/$/.exec(path);
  if (m) return ok({ id: m[1], ...sessions.get(m[1]) });
  m = /^\/(payments|payouts)\/([^/]+)\/verify\/$/.exec(path);
  if (m) {
    const tx = transactions.get(m[2])!;
    return ok({ id: m[2], status: tx.status, requested_amount: tx.requested_amount, currency: "XOF", flow_direction: tx.flow });
  }
  if (init?.method === "POST" && path === "/payouts/initialize/") {
    const key = new Headers(init.headers).get("idempotency-key")!;
    expect(body.amount).toMatch(/^\d+\.00$/);
    expect(body.recipient.msisdn).toMatch(/^\d{8}$/);
    const id = idempotency.get(key) ?? `pay_${run}_${++seq}`;
    idempotency.set(key, id);
    transactions.set(id, transactions.get(id) ?? { status: "PENDING", requested_amount: body.amount, flow: "OUTBOUND" });
    return new Response(JSON.stringify({ message: "Payout transaction initialized successfully", id }), { status: 201 });
  }
  return new Response(JSON.stringify({ success: false, error: { code: "not_found", message: path } }), { status: 404 });
});

function signedWebhook(event: string, data: Record<string, unknown>, secret = "whsec_integration") {
  const raw = JSON.stringify({ event, data });
  const ts = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
  return new Request("http://localhost/api/webhooks/saspay", {
    method: "POST",
    body: raw,
    headers: { "x-webhook-signature": signature, "x-webhook-timestamp": ts, "x-webhook-event": event },
  });
}

const balance = async (kind: "SHOP_AVAILABLE" | "AFFILIATE_AVAILABLE" | "AFFILIATE_PAYOUT_PENDING", profileId: string) =>
  (await db.ledgerAccount.findUnique({ where: { kind_profileId: { kind, profileId } } }))?.balance ?? 0;

let shopOwner: { id: string; email: string | null; fullName: string; phone: string | null };
let affiliateId: string;

beforeAll(async () => {
  const shop = await db.shop.findFirstOrThrow({ where: { slug: "akwaba-style" }, include: { owner: true } });
  shopOwner = { ...shop.owner, email: shop.owner.email ?? "boutique-test@example.com" };
  const affiliate = await db.profile.findFirstOrThrow({ where: { promoCode: "KOFFI10" } });
  affiliateId = affiliate.id;
  // Affilié prêt à retirer : numéro vérifié, majeur, aucun retrait ouvert, 10 000 FCFA de gains de test.
  // Retraits restés ouverts par une exécution précédente : clos par la voie normale (écriture PAYOUT_FAIL).
  const open = await db.payout.findMany({ where: { profileId: affiliateId, status: { in: ["AWAITING_REVIEW", "PENDING", "PROCESSING"] } } });
  for (const p of open) await failPayout(p.id, "test");
  await db.profile.update({
    where: { id: affiliateId },
    data: {
      payoutPhone: affiliate.phone,
      payoutPhoneVerifiedAt: new Date(),
      payoutPhoneChangedAt: null,
      birthDate: affiliate.birthDate ?? new Date("2000-01-01T00:00:00Z"),
    },
  });
  await db.$transaction(async (tx) => {
    const ext = await accountId(tx, "SASPAY_EXTERNAL", null);
    const avail = await accountId(tx, "AFFILIATE_AVAILABLE", affiliateId);
    await postTransaction(tx, {
      type: "ADJUSTMENT",
      idempotencyKey: `test-credit:${Date.now()}`,
      memo: "Gains de test (intégration)",
      lines: [
        { accountId: ext, amount: -10_000 },
        { accountId: avail, amount: 10_000 },
      ],
    });
  });
});

afterAll(async () => {
  // Paiements de test restés en attente : clos, pour que la réconciliation n'interroge pas le vrai SasPay.
  await db.payment.updateMany({
    where: { status: "PENDING", providerRef: { startsWith: "sess_" } },
    data: { status: "FAILED", failureReason: "test" },
  });
  vi.unstubAllGlobals();
  await db.$disconnect();
});

describe("recharge boutique", () => {
  it("crédit uniquement après webhook signé ET vérification API ; rejouer ne crédite pas deux fois", async () => {
    const url = await startTopup({ profileId: shopOwner.id, amount: 10_000, email: shopOwner.email, name: shopOwner.fullName, phone: shopOwner.phone });
    expect(url).toMatch(/^https:\/\/sandbox-checkout\.saspay\.me\/checkout\//);
    const payment = await db.payment.findFirstOrThrow({ where: { checkoutUrl: url } });
    expect(payment.status).toBe("PENDING");
    const before = await balance("SHOP_AVAILABLE", shopOwner.id);

    // Webhook mal signé : refusé, rien ne bouge.
    const bad = await webhook(signedWebhook("transaction.success", { id: "tx_x", status: "SUCCESS" }, "mauvais"));
    expect(bad.status).toBe(401);

    // La session est payée chez SasPay.
    const txId = `tx_${run}_${++seq}`;
    sessions.set(payment.providerRef!, { ...sessions.get(payment.providerRef!)!, status: "PAID", transaction_id: txId, transaction_status: "SUCCESS" });
    transactions.set(txId, { status: "SUCCESS", requested_amount: "10000.00", flow: "INBOUND" });

    const res = await webhook(signedWebhook("transaction.success", { id: txId, status: "SUCCESS", type: "PAIEMENT" }));
    expect(res.status).toBe(200);
    expect(await balance("SHOP_AVAILABLE", shopOwner.id)).toBe(before + 10_000);
    const again = await webhook(signedWebhook("transaction.success", { id: txId, status: "SUCCESS", type: "PAIEMENT" }));
    expect(again.status).toBe(200);
    await reconcileSaspay();
    expect(await balance("SHOP_AVAILABLE", shopOwner.id)).toBe(before + 10_000);
    expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe("SUCCEEDED");
  });

  it("montant payé différent : rien n'est crédité", async () => {
    const url = await startTopup({ profileId: shopOwner.id, amount: 6_000, email: shopOwner.email, name: shopOwner.fullName, phone: shopOwner.phone });
    const payment = await db.payment.findFirstOrThrow({ where: { checkoutUrl: url } });
    const before = await balance("SHOP_AVAILABLE", shopOwner.id);
    const txId = `tx_${run}_${++seq}`;
    sessions.set(payment.providerRef!, { ...sessions.get(payment.providerRef!)!, status: "PAID", transaction_id: txId, transaction_status: "SUCCESS" });
    transactions.set(txId, { status: "SUCCESS", requested_amount: "100.00", flow: "INBOUND" });
    await webhook(signedWebhook("transaction.success", { id: txId, status: "SUCCESS" }));
    expect(await balance("SHOP_AVAILABLE", shopOwner.id)).toBe(before);
    expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe("PENDING");
  });
});

describe("retrait affilié", () => {
  it("échec SasPay : l'argent revient ; puis succès : versé, un seul retrait à la fois", async () => {
    const start = await balance("AFFILIATE_AVAILABLE", affiliateId);
    const pendingStart = await balance("AFFILIATE_PAYOUT_PENDING", affiliateId);
    const { payoutId: first } = await requestPayout(affiliateId, 3_000, "togocel");
    const p1 = await db.payout.findUniqueOrThrow({ where: { id: first } });
    expect(p1.status).toBe("PROCESSING");
    expect(await balance("AFFILIATE_AVAILABLE", affiliateId)).toBe(start - 3_000);
    expect(await balance("AFFILIATE_PAYOUT_PENDING", affiliateId)).toBe(pendingStart + 3_000);
    await expect(requestPayout(affiliateId, 2_000, "togocel")).rejects.toMatchObject({ code: "open_payout" });
    await expect(requestPayout(affiliateId, 2_000, "mtn_bj")).rejects.toBeInstanceOf(PayoutError);

    transactions.set(p1.providerRef!, { status: "FAILED", requested_amount: "3000.00", flow: "OUTBOUND" });
    await webhook(signedWebhook("transaction.failed", { id: p1.providerRef, status: "FAILED" }));
    expect((await db.payout.findUniqueOrThrow({ where: { id: first } })).status).toBe("FAILED");
    expect(await balance("AFFILIATE_AVAILABLE", affiliateId)).toBe(start);
    expect(await balance("AFFILIATE_PAYOUT_PENDING", affiliateId)).toBe(pendingStart);

    const { payoutId: second } = await requestPayout(affiliateId, 2_000, "moov_tg");
    const p2 = await db.payout.findUniqueOrThrow({ where: { id: second } });
    transactions.set(p2.providerRef!, { status: "SUCCESS", requested_amount: "2000.00", flow: "OUTBOUND" });
    await webhook(signedWebhook("transaction.success", { id: p2.providerRef, status: "SUCCESS" }));
    expect((await db.payout.findUniqueOrThrow({ where: { id: second } })).status).toBe("SUCCEEDED");
    expect(await balance("AFFILIATE_AVAILABLE", affiliateId)).toBe(start - 2_000);
    expect(await balance("AFFILIATE_PAYOUT_PENDING", affiliateId)).toBe(pendingStart);
  });

  it("numéro non vérifié : validation admin ; refus ⇒ argent rendu ; validation ⇒ envoi et numéro vérifié", async () => {
    const admin = await db.profile.findFirstOrThrow({ where: { roles: { has: "ADMIN" } } });
    await db.profile.update({ where: { id: affiliateId }, data: { payoutPhoneVerifiedAt: null } });
    const start = await balance("AFFILIATE_AVAILABLE", affiliateId);

    const refused = await requestPayout(affiliateId, 2_000, "togocel");
    expect(refused.review).toBe(true);
    const r = await db.payout.findUniqueOrThrow({ where: { id: refused.payoutId } });
    expect(r.status).toBe("AWAITING_REVIEW");
    expect(r.providerRef).toBeNull();
    expect(await balance("AFFILIATE_AVAILABLE", affiliateId)).toBe(start - 2_000);
    await rejectPayoutReview(admin.id, refused.payoutId, "Numéro injoignable");
    expect((await db.payout.findUniqueOrThrow({ where: { id: refused.payoutId } })).status).toBe("FAILED");
    expect(await balance("AFFILIATE_AVAILABLE", affiliateId)).toBe(start);
    await expect(rejectPayoutReview(admin.id, refused.payoutId, "encore")).rejects.toBeInstanceOf(AdminError);

    const approved = await requestPayout(affiliateId, 2_000, "togocel");
    await approvePayoutReview(admin.id, approved.payoutId);
    const a = await db.payout.findUniqueOrThrow({ where: { id: approved.payoutId } });
    expect(a.status).toBe("PROCESSING");
    expect(a.reviewedById).toBe(admin.id);
    expect((await db.profile.findUniqueOrThrow({ where: { id: affiliateId } })).payoutPhoneVerifiedAt).not.toBeNull();
    await failPayout(a.id, "test");
  });

  it("montant supérieur au solde refusé", async () => {
    const available = await balance("AFFILIATE_AVAILABLE", affiliateId);
    await expect(requestPayout(affiliateId, available + 1, "togocel")).rejects.toMatchObject({ code: "above_balance" });
  });

  it("grand livre toujours équilibré", async () => {
    const sum = await db.ledgerLine.aggregate({ _sum: { amount: true } });
    expect(sum._sum.amount ?? 0).toBe(0);
  });
});
