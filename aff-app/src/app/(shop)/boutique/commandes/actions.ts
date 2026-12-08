"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { applyShopAction, OrderError } from "@/server/orders/service";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { requireShop } from "@/server/shop/queries";

export type OrderActionState = { status: "idle" | "ok" | "error"; message?: string; topup?: boolean };

const schema = z.object({
  orderId: z.string().min(1).max(40),
  action: z.enum(["confirm", "deliver", "cancel"]),
});

const m = t.shop.orders.messages;

/** Confirmer / marquer livrée / annuler une commande de SA boutique. */
export async function orderAction(_prev: OrderActionState, fd: FormData): Promise<OrderActionState> {
  const { profile, shop } = await requireShop();
  const parsed = schema.safeParse({ orderId: fd.get("orderId"), action: fd.get("action") });
  if (!parsed.success) return { status: "error", message: m.error };
  const [limit, windowSeconds] = LIMITS.shopOrderActions;
  if (!(await rateLimit(`order-action:${profile.id}`, limit, windowSeconds))) {
    return { status: "error", message: m.rate };
  }
  try {
    await applyShopAction(shop.id, parsed.data.orderId, parsed.data.action);
  } catch (error) {
    if (error instanceof OrderError) {
      if (error.code === "insufficient_funds") return { status: "error", message: m.insufficient, topup: true };
      if (error.code === "conflict") return { status: "error", message: m.conflict };
      if (error.code === "not_found") return { status: "error", message: m.error };
    }
    console.error("orderAction", error);
    return { status: "error", message: m.error };
  }
  // La note de confiance (annulations, délai de confirmation) est affichée sur la vitrine en cache.
  updateTag(`shop:${shop.slug}`);
  refresh();
  return { status: "ok", message: m[parsed.data.action] };
}
