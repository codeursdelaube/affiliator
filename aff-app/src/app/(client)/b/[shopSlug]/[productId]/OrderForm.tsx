"use client";

import { MessageCircle, Minus, Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { createOrderAction, type OrderFormState } from "./actions";

const o = t.order;
const MAX_QTY = 50;

/** Carte « Commander » (canevas ProduitClient) : nom, WhatsApp, quantité, ville, code promo, total. */
export function OrderForm({
  shopSlug,
  productId,
  price,
  promoCode,
}: {
  shopSlug: string;
  productId: string;
  price: number;
  promoCode: string | null;
}) {
  const [state, action, pending] = useActionState<OrderFormState, FormData>(createOrderAction, { status: "idle" });
  const [quantity, setQuantity] = useState(1);
  const err = state.errors ?? {};
  const set = (n: number) => setQuantity(Math.min(MAX_QTY, Math.max(1, n)));

  return (
    <form
      action={action}
      noValidate
      aria-labelledby="order-title"
      className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-4 sm:p-5"
    >
      <h2 id="order-title" className="m-0 text-[19px] font-extrabold">
        {o.cardTitle}
      </h2>
      <input type="hidden" name="shopSlug" value={shopSlug} />
      <input type="hidden" name="productId" value={productId} />

      <Field id="name" label={o.name} error={err.name}>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          maxLength={80}
          aria-invalid={!!err.name || undefined}
          aria-describedby={err.name ? "name-error" : undefined}
          className="field"
        />
      </Field>

      <Field id="phone" label={o.phone} help={o.phoneHelp} error={err.phone}>
        <PhoneInput
          id="phone"
          countryLabel={o.country}
          invalid={!!err.phone}
          describedBy={err.phone ? "phone-error" : "phone-help"}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr]">
        <Field id="quantity" label={o.quantity} error={err.quantity}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => set(quantity - 1)}
              disabled={quantity <= 1}
              aria-label={o.less}
              className={buttonClass("outline", "md", "size-11 px-0")}
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <input
              id="quantity"
              name="quantity"
              inputMode="numeric"
              value={quantity}
              onChange={(ev) => set(Number(ev.target.value.replace(/\D/g, "")) || 1)}
              className="field w-16 text-center text-lg font-bold"
            />
            <button
              type="button"
              onClick={() => set(quantity + 1)}
              disabled={quantity >= MAX_QTY}
              aria-label={o.more}
              className={buttonClass("outline", "md", "size-11 px-0")}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </Field>
        <Field id="city" label={o.city} error={err.city}>
          <input
            id="city"
            name="city"
            autoComplete="address-level2"
            required
            maxLength={80}
            placeholder={o.cityPlaceholder}
            aria-invalid={!!err.city || undefined}
            aria-describedby={err.city ? "city-error" : undefined}
            className="field"
          />
        </Field>
      </div>

      <Field id="note" label={o.note}>
        <textarea id="note" name="note" rows={2} maxLength={300} placeholder={o.notePlaceholder} className="field min-h-0 py-3" />
      </Field>

      <Field id="promo" label={o.promo} error={err.promo}>
        <input
          id="promo"
          name="promo"
          defaultValue={promoCode ?? ""}
          autoCapitalize="characters"
          maxLength={30}
          aria-invalid={!!err.promo || undefined}
          aria-describedby={err.promo ? "promo-error" : undefined}
          className={`field font-bold tracking-wide uppercase ${promoCode ? "border-gold-line bg-gold-tint text-gold-ink" : ""}`}
        />
      </Field>

      <div className="flex items-baseline justify-between border-t border-divider pt-3" aria-live="polite">
        <span className="text-[15px] text-text-2">{o.total}</span>
        <strong className="font-display text-[24px] text-green-dark">{formatFcfa(price * quantity)}</strong>
      </div>

      <FormFeedback status={state.status === "error" ? "error" : "idle"} message={state.message} id="order-feedback" />
      <button type="submit" disabled={pending} className={buttonClass("whatsapp", "lg", "w-full")}>
        <MessageCircle size={20} strokeWidth={2.2} aria-hidden="true" />
        {o.submit}
      </button>
      <p className="m-0 text-center text-[13px] text-muted">{o.payDirect}</p>
    </form>
  );
}
