import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Règles SasPay pures et testées : format des montants, signature des webhooks.
 * Réf. https://docs.saspay.me (api-reference/webhooks, reference/formats).
 */

/** Entier FCFA → chaîne décimale attendue par l'API (« 5000.00 »). */
export function toSaspayAmount(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new RangeError(`Montant invalide : ${amount}`);
  return `${amount}.00`;
}

/** Chaîne décimale de l'API → entier FCFA ; null si le montant n'est pas un entier exact. */
export function fromSaspayAmount(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
  if (!match) return null;
  if (match[2] && !/^0+$/.test(match[2])) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) ? n : null;
}

/** Tolérance d'horodatage des webhooks (secondes), recommandée par SasPay. */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/**
 * Vérifie un webhook : signature = HMAC-SHA256(secret, "<timestamp>.<corps brut>") en hex minuscule,
 * horodatage (secondes Unix) à moins de 5 minutes. Comparaison à temps constant.
 */
export function verifyWebhookSignature(input: {
  rawBody: string;
  timestamp: string | null;
  signature: string | null;
  secret: string;
  nowSeconds: number;
}): { ok: true } | { ok: false; reason: "missing" | "stale" | "bad_signature" } {
  const { rawBody, timestamp, signature, secret, nowSeconds } = input;
  if (!timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return { ok: false, reason: "missing" };
  if (Math.abs(nowSeconds - Number(timestamp)) > WEBHOOK_TOLERANCE_SECONDS) return { ok: false, reason: "stale" };
  const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody, "utf8").digest();
  const given = /^[0-9a-f]{64}$/i.test(signature.trim()) ? Buffer.from(signature.trim(), "hex") : null;
  if (!given || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { ok: false, reason: "bad_signature" };
  }
  return { ok: true };
}

/** Clé de déduplication d'un webhook (aucun id d'événement n'est fourni par SasPay). */
export function webhookEventKey(event: string, data: { id?: unknown; status?: unknown }): string | null {
  if (typeof data.id !== "string" || !data.id) return null;
  return `${event}:${data.id}:${typeof data.status === "string" ? data.status : ""}`.slice(0, 255);
}
