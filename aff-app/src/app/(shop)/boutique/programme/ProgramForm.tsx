"use client";

import { Coins, Percent } from "lucide-react";
import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { computeCommission } from "@/lib/commission";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { saveProgramAction, type ProgramFormState } from "./actions";

const g = t.shop.program;
const EXAMPLE_PRICE = 10000;

export type ProgramValues = {
  type: "PERCENT" | "FIXED";
  value: string;
  validationDays: string;
  requiresApproval: boolean;
  active: boolean;
};

export function ProgramForm({
  initial,
  isNew,
  platformRateBps,
}: {
  initial: ProgramValues;
  isNew: boolean;
  platformRateBps: number;
}) {
  const [state, action, pending] = useActionState<ProgramFormState, FormData>(saveProgramAction, {
    status: "idle",
  });
  const [type, setType] = useState(initial.type);
  const [value, setValue] = useState(initial.value);

  const n = Number(value.replace(/[^\d]/g, ""));
  const valid = Number.isSafeInteger(n) && n >= 1 && (type === "FIXED" || n <= 100);
  const example = valid ? computeCommission({ type, value: n }, EXAMPLE_PRICE, 1, platformRateBps) : null;
  const err = state.errors ?? {};

  const options = [
    { id: "PERCENT" as const, title: g.percent, text: g.percentText, Icon: Percent },
    { id: "FIXED" as const, title: g.fixed, text: g.fixedText, Icon: Coins },
  ];

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <fieldset className="m-0 grid grid-cols-1 gap-3 border-0 p-0 sm:grid-cols-2">
        <legend className="sr-only">Type de commission</legend>
        {options.map(({ id, title, text, Icon }) => (
          <label
            key={id}
            className={`flex cursor-pointer flex-col gap-2 rounded-[18px] border-2 p-4 ${
              type === id ? "border-green-dark bg-wa-tint" : "border-line bg-surface"
            }`}
          >
            <input
              type="radio"
              name="type"
              value={id}
              checked={type === id}
              onChange={() => setType(id)}
              className="sr-only"
            />
            <span className="flex items-center gap-2.5">
              <span
                className={`flex size-9 items-center justify-center rounded-xl ${type === id ? "bg-green-dark text-white" : "bg-bg text-text-2"}`}
                aria-hidden="true"
              >
                <Icon size={18} strokeWidth={2} />
              </span>
              <strong className="text-base">{title}</strong>
            </span>
            <span className="text-[13px] text-text-2">{text}</span>
          </label>
        ))}
      </fieldset>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="value" label={type === "PERCENT" ? g.valuePercent : g.valueFixed} error={err.value}>
          <div className="relative">
            <input
              id="value"
              name="value"
              inputMode="numeric"
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={!!err.value || undefined}
              className="field pr-16"
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-semibold text-muted">
              {type === "PERCENT" ? "%" : "FCFA"}
            </span>
          </div>
        </Field>
        <Field id="validationDays" label={g.validationDays} help={g.validationHelp} error={err.validationDays}>
          <input
            id="validationDays"
            name="validationDays"
            inputMode="numeric"
            required
            defaultValue={initial.validationDays}
            aria-invalid={!!err.validationDays || undefined}
            aria-describedby="validationDays-help"
            className="field"
          />
        </Field>
      </div>

      {example ? (
        <div className="flex flex-col gap-1 rounded-[16px] border-[1.5px] border-gold-line bg-gold-tint p-4" aria-live="polite">
          <strong className="text-[15px] text-gold-ink">
            {g.preview(formatFcfa(EXAMPLE_PRICE), formatFcfa(example.affiliateAmount))}
          </strong>
          <span className="text-[13px] text-[#4a3700]">
            {g.previewFee(formatFcfa(example.platformFee), formatFcfa(example.total))}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-divider pt-4">
        <Switch
          name="requiresApproval"
          label={g.requiresApproval}
          help={g.requiresApprovalHelp}
          defaultChecked={initial.requiresApproval}
        />
        <Switch name="active" label={g.active} help={g.activeHelp} defaultChecked={initial.active} />
      </div>

      {!isNew ? <p className="m-0 text-[13px] text-muted">{g.changeNote}</p> : null}
      <FormFeedback status={state.status} message={state.errors ? undefined : state.message} id="program-feedback" />
      <button type="submit" disabled={pending} className={buttonClass("primary", "lg", "sm:self-start")}>
        {isNew ? g.create : g.save}
      </button>
    </form>
  );
}
