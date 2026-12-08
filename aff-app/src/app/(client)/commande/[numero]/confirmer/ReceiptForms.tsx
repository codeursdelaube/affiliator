"use client";

import { Check } from "lucide-react";
import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { t } from "@/lib/i18n/fr";
import { confirmReceiptAction, reportProblemAction, type ReceiptState } from "./actions";

const r = t.order.receipt;

/** Deux choix : « Oui, j'ai bien reçu » (vert foncé) et « J'ai un problème » (outline rouge). */
export function ReceiptForms({ number, token, canConfirm }: { number: string; token: string; canConfirm: boolean }) {
  const [yes, yesAction, yesPending] = useActionState<ReceiptState, FormData>(confirmReceiptAction, { status: "idle" });
  const [no, noAction, noPending] = useActionState<ReceiptState, FormData>(reportProblemAction, { status: "idle" });
  const [problem, setProblem] = useState(false);

  const done = yes.status === "ok" ? yes : no.status === "ok" ? no : null;
  if (done) {
    return (
      <p role="status" className="m-0 flex items-center gap-2 rounded-[14px] bg-wa-soft p-4 font-semibold text-green-dark">
        <Check size={20} strokeWidth={2.6} aria-hidden="true" />
        {done.message}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {canConfirm ? (
        <form action={yesAction}>
          <input type="hidden" name="number" value={number} />
          <input type="hidden" name="token" value={token} />
          <button type="submit" disabled={yesPending} className={buttonClass("primary", "lg", "w-full")}>
            {r.yes}
          </button>
        </form>
      ) : null}
      <FormFeedback status={yes.status} message={yes.message} />

      {problem ? (
        <form action={noAction} className="flex flex-col gap-3">
          <input type="hidden" name="number" value={number} />
          <input type="hidden" name="token" value={token} />
          <Field id="reason" label={r.problemLabel}>
            <textarea
              id="reason"
              name="reason"
              rows={3}
              required
              minLength={10}
              maxLength={500}
              placeholder={r.problemPlaceholder}
              className="field min-h-0 py-3"
            />
          </Field>
          <FormFeedback status={no.status} message={no.message} />
          <button type="submit" disabled={noPending} className={buttonClass("danger-outline", "lg", "w-full")}>
            {r.problemSubmit}
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setProblem(true)} className={buttonClass("danger-outline", "lg", "w-full")}>
          {r.problem}
        </button>
      )}
    </div>
  );
}
