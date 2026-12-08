"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ATTRIBUTION_COOKIE } from "@/config/settings";
import { t } from "@/lib/i18n/fr";
import { normalizePromoCode } from "@/lib/orders";
import { toE164 } from "@/lib/phone";
import { clientFingerprint } from "@/server/fingerprint";
import { createReport } from "@/server/admin/moderation";
import { createOrder, OrderError } from "@/server/orders/service";
import { LIMITS, rateLimit } from "@/server/rate-limit";

export type OrderFormState = {
  status: "idle" | "error";
  message?: string;
  errors?: Partial<Record<"name" | "phone" | "quantity" | "city" | "promo", string>>;
};

const e = t.order.errors;

const schema = z.object({
  shopSlug: z.string().min(1).max(80),
  productId: z.string().min(1).max(40),
  name: z.string().trim().min(2, e.name).max(80, e.name),
  country: z.string().length(2),
  phone: z.string().max(30),
  quantity: z.coerce.number().int(e.quantity).min(1, e.quantity).max(50, e.quantity),
  city: z.string().trim().min(2, e.city).max(80, e.city),
  note: z.string().trim().max(300).optional(),
  promo: z.string().max(30).optional(),
});

/** Formulaire de commande de la page produit (client sans compte). */
export async function createOrderAction(_prev: OrderFormState, fd: FormData): Promise<OrderFormState> {
  const parsed = schema.safeParse({
    shopSlug: fd.get("shopSlug"),
    productId: fd.get("productId"),
    name: fd.get("name") ?? "",
    country: fd.get("country") ?? "",
    phone: fd.get("phone") ?? "",
    quantity: fd.get("quantity") ?? "1",
    city: fd.get("city") ?? "",
    note: fd.get("note") ?? undefined,
    promo: fd.get("promo") ?? undefined,
  });
  if (!parsed.success) {
    const errors: OrderFormState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "name" || field === "quantity" || field === "city") errors[field] ??= issue.message;
    }
    return { status: "error", errors, message: Object.keys(errors).length ? undefined : e.generic };
  }
  const d = parsed.data;
  const phone = toE164(d.country, d.phone);
  if (!phone) return { status: "error", errors: { phone: e.phone } };

  const [limit, windowSeconds] = LIMITS.ordersPerClient;
  if (!(await rateLimit(`order:${await clientFingerprint()}`, limit, windowSeconds))) {
    return { status: "error", message: e.rate };
  }

  const jar = await cookies();
  let result: { number: string; confirmToken: string };
  try {
    result = await createOrder({
      shopSlug: d.shopSlug,
      productId: d.productId,
      customerName: d.name.replace(/\s+/g, " "),
      customerPhone: phone,
      customerCity: d.city.replace(/\s+/g, " "),
      note: d.note ? d.note : null,
      quantity: d.quantity,
      promoCode: normalizePromoCode(d.promo),
      cookieLinkId: jar.get(ATTRIBUTION_COOKIE)?.value ?? null,
    });
  } catch (error) {
    if (error instanceof OrderError) {
      if (error.code === "promo_unknown") return { status: "error", errors: { promo: e.promo_unknown } };
      if (error.code === "too_many" || error.code === "unavailable" || error.code === "not_found") {
        return { status: "error", message: e[error.code] };
      }
    }
    console.error("createOrder", error);
    return { status: "error", message: e.generic };
  }
  redirect(`/commande/${result.number}?t=${result.confirmToken}`);
}

export type ReportState = { status: "idle" | "ok" | "error"; message?: string };

const REPORT_REASONS = ["fake", "forbidden", "misleading", "offensive", "other"] as const;

/** Signalement d'un produit par un visiteur : limité par empreinte, revu en modération. */
export async function reportProductAction(_prev: ReportState, fd: FormData): Promise<ReportState> {
  const parsed = z
    .object({
      productId: z.string().min(1).max(40),
      reason: z.enum(REPORT_REASONS),
      details: z.string().trim().max(300).optional(),
    })
    .safeParse({ productId: fd.get("productId"), reason: fd.get("reason"), details: fd.get("details") ?? undefined });
  if (!parsed.success) return { status: "error", message: t.report.error };
  const [limit, windowSeconds] = LIMITS.reportsPerClient;
  if (!(await rateLimit(`report:${await clientFingerprint()}`, limit, windowSeconds))) {
    return { status: "error", message: t.report.rate };
  }
  const { productId, reason, details } = parsed.data;
  const text = details ? `${t.report.reasons[reason]} : ${details}` : t.report.reasons[reason];
  try {
    if (!(await createReport(productId, text))) return { status: "error", message: t.report.error };
  } catch (error) {
    console.error("reportProductAction", error);
    return { status: "error", message: t.report.error };
  }
  return { status: "ok", message: t.report.sent };
}
