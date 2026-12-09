import "server-only";
import { db } from "@/server/db";
import { fillDays, periodStart, sum, type ActivityPeriod, type DayPoint } from "@/lib/activity-stats";

type Row = { day: string; value: number };

/**
 * Activité de la plateforme sur `days` jours, et totaux de la période précédente de même durée
 * (pour l'évolution). Une requête groupée par jour et par mesure, sur 2 × `days` jours.
 */
export async function getActivity(days: ActivityPeriod, now = new Date()) {
  const start = periodStart(now, days);
  const prevStart = periodStart(now, days * 2);

  const [clicks, signups, orders, validated, revenue, roles] = await Promise.all([
    db.$queryRaw<Row[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS value
      FROM "Click" WHERE NOT "isBot" AND "createdAt" >= ${prevStart} GROUP BY 1`,
    db.$queryRaw<Row[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS value
      FROM "Profile" WHERE "createdAt" >= ${prevStart} AND "fullName" NOT LIKE '[démo]%' GROUP BY 1`,
    db.$queryRaw<Row[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS value
      FROM "Order" WHERE "createdAt" >= ${prevStart} GROUP BY 1`,
    // Ventes validées = écritures VALIDATE du grand livre (date de validation, pas de commande).
    // Seulement celles dont la commande existe encore : les écritures de démo (commandes purgées,
    // montants remis à zéro avant le LIVE) restent dans le grand livre immuable mais ne comptent pas.
    db.$queryRaw<Row[]>`
      SELECT to_char(t."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS value
      FROM "LedgerTransaction" t
      WHERE t.type = 'VALIDATE' AND t."createdAt" >= ${prevStart}
        AND EXISTS (SELECT 1 FROM "Order" o WHERE o.id = t."orderId")
      GROUP BY 1`,
    // Revenu de la plateforme : part plateforme créditée par ces mêmes écritures.
    db.$queryRaw<Row[]>`
      SELECT to_char(t."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, coalesce(sum(l.amount), 0)::int AS value
      FROM "LedgerLine" l
      JOIN "LedgerTransaction" t ON t.id = l."transactionId"
      JOIN "LedgerAccount" a ON a.id = l."accountId"
      WHERE t.type = 'VALIDATE' AND a.kind = 'PLATFORM_REVENUE' AND t."createdAt" >= ${prevStart}
        AND EXISTS (SELECT 1 FROM "Order" o WHERE o.id = t."orderId")
      GROUP BY 1`,
    db.$queryRaw<{ shops: number; affiliates: number }[]>`
      SELECT count(*) FILTER (WHERE 'SHOP' = ANY(roles))::int AS shops,
             count(*) FILTER (WHERE 'AFFILIATE' = ANY(roles))::int AS affiliates
      FROM "Profile" WHERE "createdAt" >= ${start} AND "fullName" NOT LIKE '[démo]%'`,
  ]);

  const series = (rows: Row[]) => {
    const current = fillDays(rows, start, days);
    const previous = fillDays(rows, prevStart, days);
    return { points: current, total: sum(current), previousTotal: sum(previous) };
  };

  return {
    days,
    clicks: series(clicks),
    signups: { ...series(signups), shops: roles[0]?.shops ?? 0, affiliates: roles[0]?.affiliates ?? 0 },
    orders: series(orders),
    validated: series(validated),
    revenue: series(revenue),
  };
}

export type Activity = Awaited<ReturnType<typeof getActivity>>;
export type ActivitySeries = { points: DayPoint[]; total: number; previousTotal: number };
