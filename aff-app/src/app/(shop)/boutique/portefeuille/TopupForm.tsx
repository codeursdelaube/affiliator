"use client";

import { Wallet } from "lucide-react";
import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { TOPUP_PRESETS } from "@/config/saspay";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { topupAction, type TopupState } from "./actions";

const w = t.wallet.shop;

/** Recharge : montants rapides + montant libre, bouton vert WhatsApp « Recharger ». */
export function TopupForm({ minTopup }: { minTopup: number }) {
  const [state, action, pending] = useActionState<TopupState, FormData>(topupAction, { status: "idle" });
  const [amount, setAmount] = useState(String(Math.max(minTopup, TOPUP_PRESETS[1])));
  const n = Number(amount.replace(/\D/g, ""));

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={w.amount}>
        {TOPUP_PRESETS.filter((p) => p >= minTopup).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setAmount(String(p))}
            aria-pressed={n === p}
            className={`h-[38px] rounded-full px-4 text-sm font-semibold ${
              n === p ? "bg-green-dark text-white" : "border-[1.5px] border-line-strong bg-surface"
            }`}
          >
            {formatFcfa(p)}
          </button>
        ))}
      </div>
      <Field id="amount" label={w.other} help={w.min(formatFcfa(minTopup))}>
        <div className="relative">
          <input
            id="amount"
            name="amount"
            inputMode="numeric"
            value={amount}
            onChange={(ev) => setAmount(ev.target.value.replace(/[^\d\s]/g, ""))}
            aria-describedby="amount-help"
            className="field pr-16 text-lg font-bold"
          />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-semibold text-muted">
            FCFA
          </span>
        </div>
      </Field>
      <FormFeedback status={state.status === "error" ? "error" : "idle"} message={state.message} />
      <button type="submit" disabled={pending || !n} className={buttonClass("whatsapp", "lg", "sm:self-start")}>
        <Wallet size={20} strokeWidth={2.2} aria-hidden="true" />
        {w.submit(formatFcfa(n || 0))}
      </button>
    </form>
  );
}
