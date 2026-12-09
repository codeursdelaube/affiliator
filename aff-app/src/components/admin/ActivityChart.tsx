import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { bucketize, bucketSize, changePercent, niceMax, type DayPoint } from "@/lib/activity-stats";
import { t } from "@/lib/i18n/fr";

const a = t.admin.activity;

const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDay = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`));
const num = new Intl.NumberFormat("fr-FR");

/**
 * Histogramme d'une seule mesure (une barre par jour, ou par semaine au-delà de 31 jours), en HTML :
 * net à toutes les tailles, infobulle au survol ET au focus clavier (CSS seul, sans JavaScript),
 * tableau des valeurs dans « Voir les données ». Une seule série : pas de légende, le titre la nomme.
 */
export function ActivityChart({
  title,
  points,
  total,
  previousTotal,
  days,
  format = (n) => num.format(n),
  unit,
  caption,
}: {
  title: string;
  points: DayPoint[];
  total: number;
  previousTotal: number;
  days: number;
  format?: (n: number) => string;
  unit: (n: number) => string; // « 3 clics », pour l'infobulle et le lecteur d'écran
  caption?: string;
}) {
  const size = bucketSize(days);
  const bars = bucketize(points, size);
  const max = niceMax(Math.max(...bars.map((b) => b.value), 0));
  const change = changePercent(total, previousTotal);
  const label = (b: (typeof bars)[number]) =>
    size === 1 ? shortDay(b.start) : a.week(shortDay(b.start), shortDay(b.end));
  const n = bars.length;

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h3 className="m-0 text-[15px] font-bold text-text-2">{title}</h3>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <strong className="text-[26px] leading-tight">{format(total)}</strong>
          {change === null ? (
            <span className="text-xs text-muted">{a.noComparison}</span>
          ) : (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                change < 0 ? "text-danger" : "text-green-dark"
              }`}
            >
              {change < 0 ? <ArrowDownRight size={14} aria-hidden /> : <ArrowUpRight size={14} aria-hidden />}
              {a.change(change)}
            </span>
          )}
        </div>
        {caption ? <span className="text-xs text-muted">{caption}</span> : null}
      </div>

      <div className="flex gap-2 pt-1.5">
        {/* Axe : 3 graduations seulement, en encre secondaire, centrées sur leurs lignes. */}
        <div className="relative h-[132px] flex-none text-right text-[11px] leading-none text-muted tabular-nums">
          <span className="invisible block">{format(max)}</span>
          <span className="absolute right-0 top-0 -translate-y-1/2">{format(max)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{format(max / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-divider" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-divider" />
          <ul
            role="list"
            aria-label={title}
            className={`relative m-0 flex h-[132px] list-none items-end border-b border-line-strong p-0 ${
              n > 20 ? "gap-[2px]" : "gap-1"
            }`}
          >
            {bars.map((b, i) => {
              const pct = (b.value / max) * 100;
              const align = i < n / 3 ? "left-0" : i >= (2 * n) / 3 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <li
                  key={b.start}
                  tabIndex={0}
                  aria-label={`${label(b)} : ${unit(b.value)}`}
                  className="group relative flex h-full min-w-0 flex-1 items-end outline-none"
                >
                  <span
                    className="block w-full rounded-t-[4px] bg-green-dark group-hover:bg-green-darker group-focus-visible:bg-green-darker"
                    style={{ height: b.value > 0 ? `max(${pct}%, 3px)` : 0 }}
                  />
                  <span
                    role="tooltip"
                    className={`pointer-events-none absolute bottom-full z-10 mb-1.5 hidden whitespace-nowrap rounded-lg bg-green-ink px-2.5 py-1.5 text-xs text-white group-hover:block group-focus-visible:block ${align}`}
                  >
                    <span className="block text-white/75">{label(b)}</span>
                    <strong className="font-semibold">{unit(b.value)}</strong>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted">
            <span>{shortDay(bars[0].start)}</span>
            {n > 2 ? <span>{shortDay(bars[Math.floor(n / 2)].start)}</span> : null}
            <span>{size === 1 ? a.today : shortDay(bars[n - 1].start)}</span>
          </div>
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-[13px] font-semibold text-text-2">{a.showData}</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1 font-semibold">{size === 1 ? a.colDay : a.colWeek}</th>
                <th className="py-1 text-right font-semibold">{title}</th>
              </tr>
            </thead>
            <tbody>
              {[...bars].reverse().map((b) => (
                <tr key={b.start} className="border-t border-divider">
                  <td className="py-1">{label(b)}</td>
                  <td className="py-1 text-right tabular-nums">{format(b.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
