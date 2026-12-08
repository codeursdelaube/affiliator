"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./Button";

/** Bouton d'envoi qui demande confirmation (actions destructrices). */
export function ConfirmSubmit({
  message,
  variant = "outline",
  size = "sm",
  className = "",
  children,
}: {
  message: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      className={buttonClass(variant, size, className)}
    >
      {children}
    </button>
  );
}
