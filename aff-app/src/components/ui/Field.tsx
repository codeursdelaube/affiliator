import type { ReactNode } from "react";

/** Champ de formulaire : libellé, contrôle, aide et erreur reliés par aria-describedby. */
export function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {help ? (
        <p id={`${id}-help`} className="m-0 text-[13px] text-muted">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="m-0 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Retour d'un formulaire (succès en vert, erreur en rouge). */
export function FormFeedback({
  status,
  message,
  id,
}: {
  status: "idle" | "ok" | "error";
  message?: string;
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role={status === "error" ? "alert" : "status"}
      className={`m-0 text-sm font-medium ${status === "error" ? "text-danger" : "text-green-dark"}`}
    >
      {message}
    </p>
  );
}
