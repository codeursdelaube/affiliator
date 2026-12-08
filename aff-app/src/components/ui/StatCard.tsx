import type { ReactNode } from "react";

/** Carte de chiffre (DESIGN.md §6) : libellé 13px, valeur 26px, légende 12px. */
export function StatCard({
  label,
  value,
  caption,
  captionTone = "muted",
}: {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  captionTone?: "muted" | "green" | "gold";
}) {
  const tone =
    captionTone === "green"
      ? "font-semibold text-green-dark"
      : captionTone === "gold"
        ? "font-semibold text-gold-text"
        : "text-muted";
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-[18px]">
      <span className="text-[13px] text-muted">{label}</span>
      <strong className="text-[26px] leading-tight">{value}</strong>
      {caption ? <span className={`text-xs ${tone}`}>{caption}</span> : null}
    </div>
  );
}
