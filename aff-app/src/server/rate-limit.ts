import "server-only";
import { db } from "@/server/db";

/**
 * Limitation de débit à fenêtre fixe, atomique (une seule requête SQL, sans course possible).
 * Retourne true si l'action est autorisée.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" (key, count, "windowStart", "createdAt", "updatedAt")
    VALUES (${key}, 1, now(), now(), now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}::double precision) THEN 1
        ELSE "RateLimit".count + 1
      END,
      "windowStart" = CASE
        WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}::double precision) THEN now()
        ELSE "RateLimit"."windowStart"
      END,
      "updatedAt" = now()
    RETURNING count`;
  return (rows[0]?.count ?? Infinity) <= limit;
}

/** Limites utilisées par l'application (clé → [nombre, fenêtre en secondes]). */
export const LIMITS = {
  otpPerPhone: [3, 10 * 60],
  otpPerEmail: [3, 10 * 60],
  oauthPerClient: [20, 60 * 60],
  otpPerClient: [10, 60 * 60],
  verifyPerPhone: [6, 10 * 60],
  verifyPerEmail: [6, 10 * 60],
  clicksPerClient: [60, 60 * 60],
  ordersPerClient: [8, 60 * 60],
  receiptPerClient: [10, 60 * 60],
  shopOrderActions: [120, 60 * 60],
  phoneCodePerProfile: [3, 15 * 60],
  phoneCodePerPhone: [5, 24 * 60 * 60],
  topupsPerProfile: [10, 60 * 60],
  payoutsPerProfile: [5, 60 * 60],
  adminActions: [300, 60 * 60],
  reportsPerClient: [5, 60 * 60],
  contactPerClient: [3, 60 * 60],
} as const satisfies Record<string, readonly [number, number]>;
