"use client";

import { useActionState } from "react";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { FormFeedback } from "@/components/ui/Field";
import { t } from "@/lib/i18n/fr";
import type { ShopOrderAction } from "@/lib/orders";
import { orderAction, type OrderActionState } from "./actions";

const o = t.shop.orders;

/**
 * Boutons d'action d'une commande. `compact` : seulement l'action principale (ligne de liste).
 * Annuler demande toujours une confirmation.
 */
export function OrderActions({
  orderId,
  actions,
  compact,
}: {
  orderId: string;
  actions: ShopOrderAction[];
  compact?: boolean;
}) {
  const [state, action, pending] = useActionState<OrderActionState, FormData>(orderAction, { status: "idle" });
  const shown = compact ? actions.filter((a) => a !== "cancel").slice(0, 1) : actions;
  if (shown.length === 0) return null;

  return (
    <div className={`flex flex-col gap-2 ${compact ? "items-end" : ""}`}>
      <div className={`flex flex-wrap gap-2 ${compact ? "justify-end" : ""}`}>
        {shown.map((a) =>
          a === "cancel" ? (
            <form key={a} action={action}>
              <input type="hidden" name="orderId" value={orderId} />
              <input type="hidden" name="action" value={a} />
              <ConfirmSubmit message={o.cancelConfirm} variant="danger-outline" size="md">
                {o.actions.cancel}
              </ConfirmSubmit>
            </form>
          ) : (
            <form key={a} action={action}>
              <input type="hidden" name="orderId" value={orderId} />
              <input type="hidden" name="action" value={a} />
              <button
                type="submit"
                disabled={pending}
                className={buttonClass("primary", compact ? "sm" : "md", compact ? "min-h-10 font-bold" : "font-bold")}
              >
                {o.actions[a]}
              </button>
            </form>
          ),
        )}
      </div>
      <FormFeedback status={state.status} message={state.message} />
      {state.topup ? (
        <ButtonLink href="/boutique/portefeuille" variant="whatsapp" size="sm" className="font-bold">
          {o.topup}
        </ButtonLink>
      ) : null}
    </div>
  );
}
