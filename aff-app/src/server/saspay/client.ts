import "server-only";
import { ProxyAgent, fetch as proxiedFetch } from "undici";
import { env } from "@/lib/env";
import { toSaspayAmount } from "@/lib/saspay-rules";

/**
 * Client SasPay, écrit d'après https://docs.saspay.me (API v1, spécification OpenAPI).
 * - Base : https://sandbox-api.saspay.me/api/v1 (sandbox) ou https://api.saspay.me/api/v1 (production) ;
 *   l'environnement est choisi par l'HÔTE, pas par la clé (une clé sk_test_ sur l'hôte de production
 *   traite de l'argent réel) : l'hôte de production est refusé hors production (src/lib/env.ts).
 * - Authentification : `Authorization: Bearer <clé secrète>`, serveur uniquement.
 * - Réponses : `{ success: true, data, code }` ou `{ success: false, error: { message, code }, code }`.
 * - Montants : chaînes décimales (« 5000.00 »).
 * - `Idempotency-Key` pris en charge sur /payments/softpay/, /payouts/initialize/ et /payments/{id}/retry/
 *   (PAS sur /checkout-sessions/).
 * - Versements : SasPay n'accepte que des IP en liste blanche. Vercel n'a pas d'IP de sortie fixe :
 *   les appels /payouts/ passent par un proxy à IP fixe (Fixie) si SASPAY_PROXY_URL ou FIXIE_URL est défini.
 */

export class SaspayError extends Error {
  constructor(
    readonly status: number, // 0 = erreur réseau / délai dépassé
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "SaspayError";
  }

  /** Refus définitif : rejouer la même requête ne changera rien (4xx hors 408/409/425/429). */
  get definitive(): boolean {
    return this.status >= 400 && this.status < 500 && ![408, 409, 425, 429].includes(this.status);
  }
}

export function isSaspayConfigured(): boolean {
  return !!env().SASPAY_SECRET_KEY;
}

function baseUrl(): string {
  const base = env().SASPAY_API_BASE_URL.replace(/\/+$/, "");
  return base.endsWith("/api/v1") ? base : `${base}/api/v1`;
}

const TIMEOUT_MS = 20_000;

let proxyAgent: { url: string; agent: ProxyAgent } | null = null;

/** Agent du proxy à IP fixe (réutilisé entre requêtes), ou null s'il n'est pas configuré. */
function fixedIpAgent(): ProxyAgent | null {
  const url = env().SASPAY_PROXY_URL ?? env().FIXIE_URL;
  if (!url) return null;
  if (proxyAgent?.url !== url) proxyAgent = { url, agent: new ProxyAgent(url) };
  return proxyAgent.agent;
}

async function request<T>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  idempotencyKey?: string,
  options: { fixedIp?: boolean } = {},
): Promise<T> {
  const key = env().SASPAY_SECRET_KEY;
  if (!key) throw new SaspayError(0, "not_configured", "Clé SasPay absente (SASPAY_SECRET_KEY)");
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  const init = {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };
  const agent = options.fixedIp ? fixedIpAgent() : null;

  let response: Pick<Response, "ok" | "status" | "statusText" | "json">;
  try {
    response = agent
      ? await proxiedFetch(`${baseUrl()}${path}`, { ...init, dispatcher: agent })
      : await fetch(`${baseUrl()}${path}`, { ...init, cache: "no-store" });
  } catch (error) {
    throw new SaspayError(0, "network", error instanceof Error ? error.message : "Erreur réseau");
  }

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    // Corps vide ou non JSON : traité ci-dessous selon le code HTTP.
  }
  const envelope = (json ?? {}) as { success?: boolean; data?: unknown; error?: unknown };
  if (!response.ok || envelope.success === false) {
    const err = envelope.error as { code?: unknown; message?: unknown } | Record<string, unknown> | undefined;
    const code = typeof err?.code === "string" ? err.code : response.ok ? "error" : `http_${response.status}`;
    const message =
      typeof err?.message === "string" ? err.message : err ? JSON.stringify(err).slice(0, 300) : response.statusText;
    throw new SaspayError(response.ok ? 422 : response.status, code, message);
  }
  // Certaines réponses documentées (softpay, payouts) sont « à plat » : on accepte les deux formes.
  return (envelope.data ?? json) as T;
}

// ---------------------------------------------------------------------------
// Encaissement : page de paiement hébergée (POST /checkout-sessions/)
// ---------------------------------------------------------------------------

export type CheckoutSession = { id: string; checkout_url: string; status: string; slug?: string };

export function createCheckoutSession(input: {
  amount: number;
  currency: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  country?: string;
  description?: string;
  returnUrl?: string;
  metadata?: Record<string, string>;
  feeChargeMode?: "ADD_ON" | "DEDUCTED";
  expiresAt?: Date;
}): Promise<CheckoutSession> {
  return request<CheckoutSession>("POST", "/checkout-sessions/", {
    amount: toSaspayAmount(input.amount),
    currency: input.currency,
    customer_email: input.customerEmail,
    customer_name: input.customerName,
    customer_phone: input.customerPhone,
    country: input.country,
    description: input.description,
    return_url: input.returnUrl,
    metadata: input.metadata,
    fee_charge_mode: input.feeChargeMode,
    expires_at: input.expiresAt?.toISOString(),
  });
}

/** Statuts de session : PENDING, PAID, EXPIRED, CANCELLED. */
export type CheckoutStatus = {
  id: string;
  status: string;
  transaction_id: string | null;
  transaction_status: string | null;
};

export function getCheckoutStatus(sessionId: string): Promise<CheckoutStatus> {
  return request<CheckoutStatus>("GET", `/checkout-sessions/${encodeURIComponent(sessionId)}/status/`);
}

/** Transaction SasPay (vérification) — statuts : PENDING, SUCCESS, FAILED, CANCELLED. */
export type SaspayTransaction = {
  id: string;
  reference?: string;
  status: string;
  requested_amount: string;
  currency: string;
  transaction_type?: string; // PAIEMENT, RETRAIT…
  flow_direction?: string; // INBOUND, OUTBOUND
};

export function verifyPayment(transactionId: string): Promise<SaspayTransaction> {
  return request<SaspayTransaction>("GET", `/payments/${encodeURIComponent(transactionId)}/verify/`);
}

// ---------------------------------------------------------------------------
// Versements vers mobile money (POST /payouts/initialize/)
// ---------------------------------------------------------------------------

export function initializePayout(
  input: {
    amount: number;
    currency: string;
    country: string;
    method: string; // code opérateur, ex. togocel
    msisdn: string; // numéro national du bénéficiaire
    phone: string; // E.164
    firstName?: string;
    lastName?: string;
    email?: string;
    description?: string;
    metadata?: Record<string, string>;
    feeChargeMode?: "ADD_ON" | "DEDUCTED";
  },
  idempotencyKey: string,
): Promise<{ id: string }> {
  return request<{ id: string }>(
    "POST",
    "/payouts/initialize/",
    {
      amount: toSaspayAmount(input.amount),
      currency: input.currency,
      country: input.country,
      description: input.description,
      customer: {
        phone: input.phone,
        first_name: input.firstName,
        last_name: input.lastName,
        email: input.email,
      },
      method: input.method,
      recipient: { msisdn: input.msisdn },
      metadata: input.metadata,
      fee_charge_mode: input.feeChargeMode,
    },
    idempotencyKey,
    { fixedIp: true },
  );
}

export function verifyPayout(transactionId: string): Promise<SaspayTransaction> {
  return request<SaspayTransaction>("GET", `/payouts/${encodeURIComponent(transactionId)}/verify/`, undefined, undefined, {
    fixedIp: true,
  });
}
