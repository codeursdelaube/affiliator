"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/Field";
import { t } from "@/lib/i18n/fr";
import { contactAction, type ContactState } from "./actions";

const c = t.contact;

export function ContactForm() {
  const [state, action] = useActionState<ContactState, FormData>(contactAction, { status: "idle" });
  if (state.status === "ok") return <FormFeedback status="ok" message={state.message} />;
  return (
    <form action={action} className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-5">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {c.name}
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field font-normal" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {c.contact}
        <input name="contact" required minLength={5} maxLength={120} className="field font-normal" />
        <span className="text-xs font-normal text-muted">{c.contactHelp}</span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {c.topic}
        <select name="topic" required defaultValue="order" className="field font-normal">
          {(Object.keys(c.topics) as (keyof typeof c.topics)[]).map((k) => (
            <option key={k} value={k}>
              {c.topics[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {c.message}
        <textarea name="message" required minLength={10} maxLength={2000} rows={5} className="field font-normal" />
        <span className="text-xs font-normal text-muted">{c.messageHelp}</span>
      </label>
      <div aria-hidden="true" className="hidden">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <Send />
      <FormFeedback status={state.status} message={state.message} />
    </form>
  );
}

function Send() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClass("primary", "md", "self-start")}>
      {c.submit}
    </button>
  );
}
