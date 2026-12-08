import "server-only";
import { db } from "@/server/db";

export type DailyPoint = { day: string; value: number }; // day = AAAA-MM-JJ (UTC = heure de Lomé)

/**
 * Trafic quotidien des N derniers jours (jours sans activité inclus, à 0) :
 * clics humains (robots exclus) et commandes. Filtre par boutique ou par affilié.
 */
export async function getDailyTraffic(
  scope: { shopId: string } | { affiliateId: string } | { all: true },
  days = 14,
): Promise<{ clicks: DailyPoint[]; orders: DailyPoint[] }> {
  const shopId = "shopId" in scope ? scope.shopId : null;
  const affiliateId = "affiliateId" in scope ? scope.affiliateId : null;
  const span = Math.max(1, Math.min(90, Math.floor(days))) - 1;

  const [clicks, orders] = await Promise.all([
    db.$queryRaw<{ day: string; value: number }[]>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COUNT(c.id)::int AS value
      FROM generate_series(current_date - ${span}::int, current_date, interval '1 day') AS d(day)
      LEFT JOIN "Click" c ON c."createdAt" >= d.day AND c."createdAt" < d.day + interval '1 day'
        AND c."isBot" = false
        AND EXISTS (
          SELECT 1 FROM "AffiliateLink" l JOIN "Product" p ON p.id = l."productId"
          WHERE l.id = c."linkId"
            AND (${shopId}::text IS NULL OR p."shopId" = ${shopId})
            AND (${affiliateId}::uuid IS NULL OR l."affiliateId" = ${affiliateId}::uuid)
        )
      GROUP BY d.day ORDER BY d.day`,
    db.$queryRaw<{ day: string; value: number }[]>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COUNT(o.id)::int AS value
      FROM generate_series(current_date - ${span}::int, current_date, interval '1 day') AS d(day)
      LEFT JOIN "Order" o ON o."createdAt" >= d.day AND o."createdAt" < d.day + interval '1 day'
        AND (${shopId}::text IS NULL OR o."shopId" = ${shopId})
        AND (${affiliateId}::uuid IS NULL OR EXISTS (
          SELECT 1 FROM "AffiliateLink" l WHERE l.id = o."linkId" AND l."affiliateId" = ${affiliateId}::uuid))
      GROUP BY d.day ORDER BY d.day`,
  ]);
  return { clicks, orders };
}
