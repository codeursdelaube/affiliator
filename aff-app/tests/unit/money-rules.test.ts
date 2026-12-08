import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ageOn, feeChargeMode, payoutBlock, payoutNeedsReview } from "@/lib/payout-rules";
import { fromSaspayAmount, toSaspayAmount, verifyWebhookSignature, webhookEventKey } from "@/lib/saspay-rules";

describe("montants SasPay", () => {
  it("entier FCFA ↔ chaîne décimale", () => {
    expect(toSaspayAmount(5000)).toBe("5000.00");
    expect(() => toSaspayAmount(0)).toThrow();
    expect(() => toSaspayAmount(12.5)).toThrow();
    expect(fromSaspayAmount("5000.00")).toBe(5000);
    expect(fromSaspayAmount("5000")).toBe(5000);
    expect(fromSaspayAmount("2537.50")).toBeNull();
    expect(fromSaspayAmount("abc")).toBeNull();
    expect(fromSaspayAmount(undefined)).toBeNull();
  });
});

describe("signature des webhooks", () => {
  const secret = "whsec_test";
  const body = '{"event":"transaction.success","data":{"id":"tx_1","status":"SUCCESS"}}';
  const now = 1_800_000_000;
  const sign = (ts: number, raw = body) => createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");

  it("accepte une signature valide et récente", () => {
    expect(verifyWebhookSignature({ rawBody: body, timestamp: String(now), signature: sign(now), secret, nowSeconds: now + 10 })).toEqual({ ok: true });
  });
  it("refuse corps modifié, mauvaise clé, horodatage trop ancien ou en-têtes absents", () => {
    const sig = sign(now);
    expect(verifyWebhookSignature({ rawBody: body + " ", timestamp: String(now), signature: sig, secret, nowSeconds: now }).ok).toBe(false);
    expect(verifyWebhookSignature({ rawBody: body, timestamp: String(now), signature: sig, secret: "autre", nowSeconds: now }).ok).toBe(false);
    expect(verifyWebhookSignature({ rawBody: body, timestamp: String(now), signature: sig, secret, nowSeconds: now + 301 })).toEqual({ ok: false, reason: "stale" });
    expect(verifyWebhookSignature({ rawBody: body, timestamp: null, signature: sig, secret, nowSeconds: now })).toEqual({ ok: false, reason: "missing" });
    expect(verifyWebhookSignature({ rawBody: body, timestamp: String(now), signature: "zz", secret, nowSeconds: now }).ok).toBe(false);
  });
  it("clé de déduplication : événement + transaction + statut", () => {
    expect(webhookEventKey("transaction.success", { id: "tx_1", status: "SUCCESS" })).toBe("transaction.success:tx_1:SUCCESS");
    expect(webhookEventKey("webhook.test", {})).toBeNull();
  });
});

describe("validation admin du premier retrait", () => {
  it("numéro non vérifié : validation admin ; vérifié : envoi direct", () => {
    expect(payoutNeedsReview(null)).toBe(true);
    expect(payoutNeedsReview(new Date())).toBe(false);
  });
});

describe("conditions de retrait", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  const ok = {
    amount: 5000,
    available: 8000,
    minPayout: 2000,
    hasOpenPayout: false,
    payoutPhone: "+22890000021",
    payoutPhoneChangedAt: null,
    birthDate: new Date("2000-01-01T00:00:00Z"),
    now,
    cooldownHours: 48,
    minAge: 18,
  };

  it("autorise un retrait valide", () => {
    expect(payoutBlock(ok)).toBeNull();
    expect(payoutBlock({ ...ok, amount: 8000 })).toBeNull();
  });
  it("bloque montant, solde, retrait en cours", () => {
    expect(payoutBlock({ ...ok, amount: 1999 })).toBe("below_min");
    expect(payoutBlock({ ...ok, amount: 8001 })).toBe("above_balance");
    expect(payoutBlock({ ...ok, amount: 2500.5 })).toBe("amount_invalid");
    expect(payoutBlock({ ...ok, hasOpenPayout: true })).toBe("open_payout");
  });
  it("bloque numéro absent ou changé depuis moins de 48 h", () => {
    expect(payoutBlock({ ...ok, payoutPhone: null })).toBe("no_phone");
    expect(payoutBlock({ ...ok, payoutPhoneChangedAt: new Date("2026-12-07T12:00:00Z") })).toBe("phone_cooldown");
    expect(payoutBlock({ ...ok, payoutPhoneChangedAt: new Date("2026-12-06T11:00:00Z") })).toBeNull();
  });
  it("18 ans révolus", () => {
    expect(ageOn(new Date("2008-12-09T00:00:00Z"), now)).toBe(17);
    expect(ageOn(new Date("2008-12-08T00:00:00Z"), now)).toBe(18);
    expect(payoutBlock({ ...ok, birthDate: new Date("2008-12-09T00:00:00Z") })).toBe("underage");
    expect(payoutBlock({ ...ok, birthDate: null })).toBe("no_birthdate");
  });
  it("mode de frais selon qui paie", () => {
    expect(feeChargeMode("topup", "SHOP")).toBe("ADD_ON");
    expect(feeChargeMode("topup", "PLATFORM")).toBe("DEDUCTED");
    expect(feeChargeMode("payout", "AFFILIATE")).toBe("DEDUCTED");
    expect(feeChargeMode("payout", "PLATFORM")).toBe("ADD_ON");
  });
});
