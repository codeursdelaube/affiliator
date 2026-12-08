import { Check } from "lucide-react";
import { t } from "@/lib/i18n/fr";

/**
 * Pastilles de statut (DESIGN.md §6), toujours avec un mot (jamais la couleur seule).
 * Nouvelle = jaune · Confirmée = vert doux · Livrée/Reçue = gris · Validée = vert foncé ·
 * Annulée = gris discret · Litige = rouge. Retraits : En cours = jaune, Payé = vert foncé, Échoué = rouge.
 */
const TONE = {
  gold: "bg-gold-soft text-gold-ink",
  green: "bg-wa-soft text-green-dark",
  grey: "bg-divider text-nav",
  solid: "bg-green-dark text-white",
  muted: "bg-divider text-muted",
  danger: "bg-danger-soft text-danger",
} as const;

type Tone = keyof typeof TONE;

const ORDER: Record<keyof typeof t.status.order, Tone> = {
  NEW: "gold",
  CONFIRMED: "green",
  DELIVERED: "grey",
  RECEIVED: "grey",
  VALIDATED: "solid",
  CANCELLED: "muted",
  DISPUTED: "danger",
};

const COMMISSION: Record<keyof typeof t.status.commission, Tone> = {
  ESTIMATED: "gold",
  LOCKED: "green",
  MATURING: "grey",
  AVAILABLE: "solid",
  RELEASED: "muted",
  FROZEN: "danger",
};

const PAYOUT: Record<keyof typeof t.status.payout, Tone> = {
  AWAITING_REVIEW: "gold",
  PENDING: "gold",
  PROCESSING: "gold",
  SUCCEEDED: "solid",
  FAILED: "danger",
};

function Pill({ tone, label, check }: { tone: Tone; label: string; check?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${TONE[tone]}`}
    >
      {check ? <Check size={12} strokeWidth={2.8} aria-hidden="true" /> : null}
      {label}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: keyof typeof t.status.order }) {
  return <Pill tone={ORDER[status]} label={t.status.order[status]} check={status === "RECEIVED"} />;
}

export function CommissionStatusBadge({ status }: { status: keyof typeof t.status.commission }) {
  return <Pill tone={COMMISSION[status]} label={t.status.commission[status]} />;
}

export function PayoutStatusBadge({ status }: { status: keyof typeof t.status.payout }) {
  return <Pill tone={PAYOUT[status]} label={t.status.payout[status]} />;
}
