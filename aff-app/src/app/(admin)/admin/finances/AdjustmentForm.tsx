"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/Field";
import { formatFcfa } from "@/lib/format";
import { adjustLedgerAction } from "../actions";

export type ShopBalanceOption = { id: string; name: string; balance: number };

export function AdjustmentForm({ shops }: { shops: ShopBalanceOption[] }) {
  const [state, formAction] = useActionState(adjustLedgerAction, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3 rounded-[18px] border border-line bg-surface p-5 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
        Boutique
        <select name="shopId" required className="field h-11 text-sm font-normal">
          <option value="">Choisir une boutique</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({formatFcfa(s.balance)} dispo)
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
        Opération
        <select name="direction" required defaultValue="debit" className="field h-11 text-sm font-normal">
          <option value="debit">Débiter (retirer du solde boutique)</option>
          <option value="credit">Créditer (ajouter au solde boutique)</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
        Montant (FCFA)
        <input
          name="amount"
          type="number"
          inputMode="numeric"
          min={1}
          max={10000000}
          step={1}
          required
          placeholder="Ex. 2500"
          className="field h-11 text-sm font-normal"
        />
      </label>

      <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
        Motif (journal d&apos;audit)
        <input
          name="reason"
          type="text"
          required
          minLength={3}
          maxLength={300}
          placeholder="Ex. Retrait effectué sur SasPay"
          className="field h-11 text-sm font-normal"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SubmitButton />
        <FormFeedback status={state.status} message={state.message} />
      </div>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (!window.confirm("Confirmer cette écriture comptable ? Elle est immuable et journalisée.")) {
          e.preventDefault();
        }
      }}
      className={buttonClass("outline", "sm")}
    >
      Passer l&apos;ajustement
    </button>
  );
}
