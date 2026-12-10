/**
 * Statistiques d'activité de l'admin (fonctions pures, testées) : séries quotidiennes complètes,
 * évolution par rapport à la période précédente, taux.
 * Jours en UTC (heure du Togo, de la Côte d'Ivoire, du Burkina et du Sénégal ; Bénin UTC+1).
 */

export const ACTIVITY_PERIODS = [7, 30, 90] as const;
export type ActivityPeriod = (typeof ACTIVITY_PERIODS)[number];

export function parseActivityPeriod(v: unknown): ActivityPeriod {
  const n = Number(v);
  return (ACTIVITY_PERIODS as readonly number[]).includes(n) ? (n as ActivityPeriod) : 30;
}

export type DayPoint = { day: string; value: number }; // day = AAAA-MM-JJ (UTC)

/** Premier jour (UTC, 00:00) d'une période de `days` jours se terminant aujourd'hui. */
export function periodStart(now: Date, days: number): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - (days - 1));
  return d;
}

export function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Série quotidienne complète (jours sans activité = 0) à partir de lignes groupées par jour. */
export function fillDays(rows: readonly { day: string; value: number }[], start: Date, days: number): DayPoint[] {
  const byDay = new Map(rows.map((r) => [r.day, r.value]));
  const out: DayPoint[] = [];
  const d = new Date(start);
  for (let i = 0; i < days; i++) {
    const key = dayKey(d);
    out.push({ day: key, value: byDay.get(key) ?? 0 });
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function sum(points: readonly DayPoint[]): number {
  return points.reduce((n, p) => n + p.value, 0);
}

/** Évolution en % arrondie (null si la période précédente est à 0 : pas de comparaison honnête). */
export function changePercent(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Taux en % à une décimale (null si le dénominateur est 0). */
export function ratePercent(part: number, whole: number): number | null {
  if (whole === 0) return null;
  return Math.round((part / whole) * 1000) / 10;
}

/** Graduation de l'axe : maximum « rond » ≥ max (1, 2, 5 × 10^n), au moins 2 (milieu entier). */
export function niceMax(max: number): number {
  if (max <= 2) return 2;
  const exp = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 5, 10]) if (m * exp >= max) return m * exp;
  return 10 * exp;
}

export type Bucket = { start: string; end: string; value: number };

/**
 * Regroupe une série quotidienne en paquets de `size` jours (7 pour 90 jours : 13 barres lisibles
 * sur mobile au lieu de 90). Le dernier paquet peut être plus court.
 */
export function bucketize(points: readonly DayPoint[], size: number): Bucket[] {
  const out: Bucket[] = [];
  for (let i = 0; i < points.length; i += size) {
    const chunk = points.slice(i, i + size);
    out.push({ start: chunk[0].day, end: chunk[chunk.length - 1].day, value: sum(chunk) });
  }
  return out;
}

/** Taille des paquets selon la période : un jour par barre jusqu'à 31 jours, sinon une semaine. */
export function bucketSize(days: number): number {
  return days > 31 ? 7 : 1;
}
