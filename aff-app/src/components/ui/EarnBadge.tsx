import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";

/** « Tu gagnes 1 500 FCFA » : jaune doux, réservé à l'argent de l'affilié (DESIGN.md §6). */
export function EarnBadge({
  amount,
  size = "md",
  className = "",
}: {
  amount: number;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded-full bg-gold-soft font-bold text-gold-ink tabular-nums ${
        size === "sm" ? "px-2.5 py-0.5 text-[11px] sm:text-xs" : "px-3 py-1 text-[13px]"
      } ${className}`}
    >
      {t.affiliate.earn(formatFcfa(amount))}
    </span>
  );
}
