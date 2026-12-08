import type { Metadata } from "next";
import Link from "next/link";
import { Check, MessageCircle } from "lucide-react";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { customerOrderMessage, whatsappTo } from "@/lib/orders";
import { getCustomerOrder } from "@/server/orders/service";

export const metadata: Metadata = {
  title: "Commande enregistrée",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const s = t.order.sent;

/** Commande envoyée (canevas) : récapitulatif, aperçu du message, bouton « Continuer sur WhatsApp ». */
export default function OrderSentPage(props: PageProps<"/commande/[numero]">) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[560px] items-center px-4 py-3">
          <Logo />
        </div>
      </header>
      <main className="mx-auto flex max-w-[560px] flex-col gap-5 px-4 py-8">
        <Suspense fallback={null}>
          <OrderSent {...props} />
        </Suspense>
      </main>
    </div>
  );
}

async function OrderSent({ params, searchParams }: PageProps<"/commande/[numero]">) {
  const [{ numero }, query] = await Promise.all([params, searchParams]);
  const token = typeof query.t === "string" ? query.t : undefined;
  const order = await getCustomerOrder(numero, token);
  if (!order) return <Notice tone="danger">{s.notFound}</Notice>;

  const total = formatFcfa(order.unitPrice * order.quantity);
  const message = customerOrderMessage({
    shopName: order.shop.name,
    number: order.number,
    title: order.product.title,
    quantity: order.quantity,
    total,
    customerName: order.customerName,
    city: order.customerCity,
  });

  return (
    <>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-wa text-green-ink" aria-hidden="true">
          <Check size={34} strokeWidth={3} />
        </span>
        <h1 className="m-0 text-[26px] font-extrabold">{s.title}</h1>
        <p className="m-0 text-[15px] text-text-2">{s.subtitle}</p>
      </div>

      <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-wa-soft px-3 py-1 text-sm font-bold text-green-dark">{order.number}</span>
          <span className="flex items-center gap-2 text-[13px] text-muted">
            {s.status} <OrderStatusBadge status={order.status} />
          </span>
        </div>
        <div className="flex items-center gap-3">
          <ProductThumb url={order.product.images[0]?.url} alt="" sizes="64px" className="w-16 flex-none" />
          <div className="flex min-w-0 flex-col">
            <strong className="truncate text-[15px]">
              {order.product.title} × {order.quantity}
            </strong>
            <span className="text-[13px] text-muted">{order.shop.name}</span>
          </div>
        </div>
        <div className="flex items-baseline justify-between border-t border-divider pt-3">
          <span className="text-sm text-text-2">{s.total}</span>
          <strong className="font-display text-[22px] text-green-dark">{total}</strong>
        </div>
      </section>

      <section aria-labelledby="preview-title" className="flex flex-col gap-2">
        <h2 id="preview-title" className="m-0 text-sm font-semibold text-text-2">
          {s.preview}
        </h2>
        <div className="rounded-[16px] bg-[#ECE5DD] p-3">
          <p className="m-0 ml-auto max-w-[90%] rounded-xl bg-[#DCF8C6] px-3 py-2 text-[14px] whitespace-pre-line text-[#111B21]">
            {message}
          </p>
        </div>
      </section>

      <a href={whatsappTo(order.shop.whatsapp, message)} rel="noopener" className={buttonClass("whatsapp", "lg", "w-full")}>
        <MessageCircle size={20} strokeWidth={2.2} aria-hidden="true" />
        {s.cta}
      </a>

      <Notice tone="money">
        <strong className="block">{s.receiptTitle}</strong>
        {s.receiptText}
        {order.status === "DELIVERED" ? (
          <Link
            href={`/commande/${order.number}/confirmer?t=${token}`}
            className="mt-2 block font-bold text-gold-ink"
          >
            {s.receiptCta}
          </Link>
        ) : null}
      </Notice>
    </>
  );
}
