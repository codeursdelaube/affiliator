"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/Field";
import type { AdminState } from "./actions";

type Action = (prev: AdminState, fd: FormData) => Promise<AdminState>;

/**
 * Formulaire d'une action admin : champs cachés + bouton, retour affiché sous le bouton.
 * `confirm` demande une confirmation avant l'envoi ; `reason` ajoute un champ « motif » obligatoire.
 */
export function AdminForm({
  action,
  fields,
  label,
  variant = "outline",
  size = "sm",
  confirm,
  reason,
  reasonLabel = "Motif",
  reasonPlaceholder,
  className = "",
  children,
}: {
  action: Action;
  fields: Record<string, string>;
  label: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  confirm?: string;
  reason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  className?: string;
  children?: ReactNode;
}) {
  const [state, formAction] = useActionState(action, { status: "idle" });
  const form = (
    <form action={formAction} className={`flex flex-col gap-2 ${reason ? "" : className}`}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      {reason ? (
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
          {reasonLabel}
          <input
            name="reason"
            required
            minLength={3}
            maxLength={300}
            placeholder={reasonPlaceholder}
            className="field h-11 text-sm font-normal"
          />
        </label>
      ) : null}
      <Submit variant={variant} size={size} confirm={confirm}>
        {label}
      </Submit>
      <FormFeedback status={state.status} message={state.message} />
    </form>
  );
  if (!reason) return form;
  // Action avec motif : repliée derrière son bouton pour ne pas encombrer les listes.
  return (
    <details className={`group ${className}`} open={state.status === "error" || undefined}>
      <summary className={buttonClass(variant, size, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
        {label}
      </summary>
      <div className="mt-2 rounded-2xl border border-line bg-bg p-3">{form}</div>
    </details>
  );
}

function Submit({
  variant,
  size,
  confirm,
  children,
}: {
  variant: ButtonVariant;
  size: ButtonSize;
  confirm?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={buttonClass(variant, size, "self-start")}
    >
      {children}
    </button>
  );
}
