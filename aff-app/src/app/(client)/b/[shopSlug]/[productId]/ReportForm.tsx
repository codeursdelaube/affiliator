"use client";

import { Flag } from "lucide-react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/Field";
import { t } from "@/lib/i18n/fr";
import { reportProductAction, type ReportState } from "./actions";

const r = t.report;

/** « Signaler ce produit » : replié par défaut, sans compte. */
export function ReportForm({ productId }: { productId: string }) {
  const [state, action] = useActionState<ReportState, FormData>(reportProductAction, { status: "idle" });
  return (
    <details className="text-sm">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-muted [&::-webkit-details-marker]:hidden">
        <Flag size={14} aria-hidden="true" />
        {r.open}
      </summary>
      {state.status === "ok" ? (
        <div className="mt-3">
          <FormFeedback status="ok" message={state.message} />
        </div>
      ) : (
        <form action={action} className="mt-3 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <input type="hidden" name="productId" value={productId} />
          <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1 font-semibold">{r.title}</legend>
            {(Object.keys(r.reasons) as (keyof typeof r.reasons)[]).map((key, i) => (
              <label key={key} className="flex items-center gap-2">
                <input type="radio" name="reason" value={key} required defaultChecked={i === 0} />
                {r.reasons[key]}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1 font-semibold">
            {r.details}
            <textarea name="details" maxLength={300} rows={2} className="field font-normal" />
          </label>
          <Send />
          <FormFeedback status={state.status} message={state.message} />
        </form>
      )}
    </details>
  );
}

function Send() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClass("outline", "sm", "self-start")}>
      {r.submit}
    </button>
  );
}
