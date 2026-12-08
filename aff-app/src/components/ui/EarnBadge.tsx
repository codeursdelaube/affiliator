import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";

/** « Tu gagnes 1 500 FCFA » : jaune doux, réservé à l'argent de l'affilié (DESIGN.md §6). */
export function EarnBadge({ amount, size = "md" }: { amount: number; size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-center rounded-lg bg-gold-soft font-bold text-gold-ink ${size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-[13px]"}`}
    >
      {t.affiliate.earn(formatFcfa(amount))}
    </span>
  );
}
