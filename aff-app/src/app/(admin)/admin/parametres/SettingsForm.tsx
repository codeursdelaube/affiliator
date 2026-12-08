"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/Field";
import { SETTING_BOUNDS } from "@/lib/admin-rules";
import { t } from "@/lib/i18n/fr";
import { settingsAction } from "../actions";

const s = t.admin.settings;
type NumericKey = keyof typeof SETTING_BOUNDS;
const NUMERIC = Object.keys(SETTING_BOUNDS) as NumericKey[];

export function SettingsForm({
  settings,
}: {
  settings: Record<NumericKey, number> & { saspayFeesPaidBy: "PLATFORM" | "SHOP" | "AFFILIATE" };
}) {
  const [state, action] = useActionState(settingsAction, { status: "idle" });
  return (
    <form action={action} className="flex max-w-[640px] flex-col gap-4 rounded-[18px] border border-line bg-surface p-5">
      {NUMERIC.map((key) => {
        const field = s.fields[key];
        const [min, max] = SETTING_BOUNDS[key];
        return (
          <label key={key} className="flex flex-col gap-1">
            <span className="text-sm font-semibold">{field.label}</span>
            <span className="flex items-center gap-2">
              <input
                name={key}
                type="number"
                inputMode="numeric"
                required
                min={min}
                max={max}
                step={1}
                defaultValue={settings[key]}
                className="field max-w-[220px]"
              />
              <span className="text-sm text-muted">{field.unit}</span>
            </span>
            <span className="text-xs text-muted">{field.help}</span>
          </label>
        );
      })}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold">{s.fields.saspayFeesPaidBy.label}</span>
        <select name="saspayFeesPaidBy" defaultValue={settings.saspayFeesPaidBy} className="field max-w-[260px]">
          {(Object.keys(s.feesPaidBy) as (keyof typeof s.feesPaidBy)[]).map((v) => (
            <option key={v} value={v}>
              {s.feesPaidBy[v]}
            </option>
          ))}
        </select>
        <span className="text-xs text-muted">{s.fields.saspayFeesPaidBy.help}</span>
      </label>
      <Save />
      <FormFeedback status={state.status} message={state.message} />
    </form>
  );
}

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClass("primary", "md", "self-start")}>
      {pending ? s.saving : s.save}
    </button>
  );
}
