"use client";

import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/**
 * Activité quotidienne (une seule série ⇒ pas de légende, le titre la nomme).
 * Barres fines à bouts arrondis, grille discrète, info-bulle au survol, tableau pour lecteurs d'écran.
 */
export function DailyBarChart({
  title,
  unit,
  data,
}: {
  title: string;
  unit: (n: number) => string; // « 3 clics »
  data: { day: string; value: number }[];
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const label = (day: string) => format(parseISO(day), "EEE d MMM", { locale: fr });
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-bold">{title}</span>
        <span className="text-sm text-muted">
          <strong className="font-display text-xl text-text">{total}</strong> · {data.length} jours
        </span>
      </figcaption>
      <div className="h-44" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--color-divider)" />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={{ stroke: "var(--color-line)" }}
              tick={{ fontSize: 11, fill: "var(--color-muted)" }}
              tickFormatter={(d: string) => format(parseISO(d), "d")}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={48}
              tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            />
            <Tooltip
              cursor={{ fill: "var(--color-wa-tint)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as { day: string; value: number } | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px]">
                    <div className="text-muted">{label(p.day)}</div>
                    <strong>{unit(p.value)}</strong>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" fill="var(--color-chart)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{label(d.day)}</th>
              <td>{unit(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
