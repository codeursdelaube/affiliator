import type { ReactNode } from "react";

/** Carte de chiffre (DESIGN.md §6) : libellé 13px, valeur tabulaire, légende et icône optionnelle. */
export function StatCard({
  label,
  value,
  caption,
  captionTone = "muted",
  icon,
}: {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  captionTone?: "muted" | "green" | "gold";
  icon?: ReactNode;
}) {
  const tone =
    captionTone === "green"
      ? "font-semibold text-green-dark"
      : captionTone === "gold"
        ? "font-semibold text-gold-text"
        : "text-muted";
  return (
    <div className="flex flex-col gap-2 rounded-[18px] border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] leading-snug font-medium text-muted">{label}</span>
        {icon ? (
          <span className="flex size-8 flex-none items-center justify-center rounded-xl bg-bg text-green-dark">
            {icon}
          </span>
        ) : null}
      </div>
      <strong className="font-display text-[24px] leading-none font-extrabold tracking-tight tabular-nums sm:text-[28px]">
        {value}
      </strong>
      {caption ? <span className={`text-xs leading-snug ${tone}`}>{caption}</span> : null}
    </div>
  );
}
