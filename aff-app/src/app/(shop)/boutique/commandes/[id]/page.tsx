import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageCircle, Send } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { CommissionStatusBadge, OrderStatusBadge } from "@/components/ui/StatusBadge";
import { env } from "@/lib/env";
import { formatDate, formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { deliveryMessage, ORDER_STEPS, shopActions, stepIndex, whatsappTo } from "@/lib/orders";
import { formatPhone } from "@/lib/phone";
import { getShopOrder } from "@/server/shop/orders";
import { requireShop } from "@/server/shop/queries";
import { OrderActions } from "../OrderActions";

export const metadata: Metadata = { title: "Commande" };

const o = t.shop.orders;

/** Détail d'une commande : client, commission bloquée, suivi, actions. */
export default async function ShopOrderPage({ params }: PageProps<"/boutique/commandes/[id]">) {
  const { shop } = await requireShop();
  const { id } = await params;
  const order = await getShopOrder(shop.id, id);
  if (!order) notFound();

  const first = order.customerName.split(" ")[0];
  const total = order.unitPrice * order.quantity;
  const c = order.commission;
  const reached = stepIndex(order.status);
  const dates: Partial<Record<(typeof ORDER_STEPS)[number], Date | null>> = {
    NEW: order.createdAt,
    CONFIRMED: order.confirmedAt,
    DELIVERED: order.deliveredAt,
    RECEIVED: order.receivedAt,
  };
  const confirmUrl = new URL(
    `/commande/${order.number}/confirmer?t=${order.confirmToken}`,
    env().NEXT_PUBLIC_APP_URL,
  ).toString();

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/boutique/commandes">{o.back}</BackLink>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[24px] font-extrabold md:text-[28px]">{order.number}</h1>
        <OrderStatusBadge status={order.status} />
        <span className="text-sm text-muted">{formatDateTime(order.createdAt)}</span>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4">
          <section aria-labelledby="customer-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
            <h2 id="customer-title" className="m-0 text-[17px] font-extrabold">
              {o.customer}
            </h2>
            <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2 text-[15px] sm:grid-cols-[auto_1fr]">
              <dt className="text-muted">{o.customer}</dt>
              <dd className="m-0 font-semibold">{order.customerName}</dd>
              <dt className="text-muted">{o.phone}</dt>
              <dd className="m-0 font-semibold tabular-nums">{formatPhone(order.customerPhone)}</dd>
              {order.customerCity ? (
                <>
                  <dt className="text-muted">{o.city}</dt>
                  <dd className="m-0">{order.customerCity}</dd>
                </>
              ) : null}
              {order.note ? (
                <>
                  <dt className="text-muted">{o.note}</dt>
                  <dd className="m-0 whitespace-pre-line">{order.note}</dd>
                </>
              ) : null}
            </dl>
            <a
              href={whatsappTo(order.customerPhone, o.writeCustomerMessage(first, order.number, order.product.title))}
              rel="noopener"
              className={buttonClass("whatsapp", "md", "self-start font-bold")}
            >
              <MessageCircle size={18} strokeWidth={2.2} aria-hidden="true" />
              {o.writeCustomer}
            </a>
          </section>

          <section aria-labelledby="product-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
            <h2 id="product-title" className="m-0 text-[17px] font-extrabold">
              {o.product}
            </h2>
            <div className="flex items-center gap-3">
              <ProductThumb url={order.product.images[0]?.url} alt="" sizes="64px" className="w-16 flex-none" />
              <div className="flex min-w-0 flex-col text-[15px]">
                <strong className="truncate">{order.product.title}</strong>
                <span className="text-[13px] text-muted">
                  {o.quantity} {order.quantity} · {o.unitPrice} {formatFcfa(order.unitPrice)}
                </span>
              </div>
            </div>
            <div className="flex items-baseline justify-between border-t border-divider pt-3">
              <span className="text-sm text-text-2">{o.total}</span>
              <strong className="text-lg tabular-nums">{formatFcfa(total)}</strong>
            </div>
          </section>

          {order.status === "DELIVERED" ? (
            <section className="flex flex-col gap-2 rounded-[18px] border border-line bg-surface p-5">
              <a
                href={whatsappTo(
                  order.customerPhone,
                  deliveryMessage({ customerName: order.customerName, number: order.number, confirmUrl }),
                )}
                rel="noopener"
                className={buttonClass("whatsapp", "md", "font-bold")}
              >
                <Send size={18} strokeWidth={2.2} aria-hidden="true" />
                {o.sendLink}
              </a>
              <p className="m-0 text-[13px] text-muted">{o.sendLinkHelp}</p>
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          {c ? (
            <section
              aria-labelledby="commission-title"
              className="flex flex-col gap-2 rounded-[18px] border-[1.5px] border-gold-line bg-gold-tint p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="commission-title" className="m-0 text-[17px] font-extrabold text-gold-ink">
                  {o.commissionTitle}
                </h2>
                <CommissionStatusBadge status={c.status} />
              </div>
              {order.link ? (
                <p className="m-0 text-[13px] text-[#4a3700]">
                  {o.affiliate} : <strong>{order.link.affiliate.fullName}</strong>
                  {order.attributedVia ? ` (${o.via[order.attributedVia]})` : ""}
                </p>
              ) : null}
              <dl className="m-0 grid grid-cols-[1fr_auto] gap-y-1 text-sm text-[#4a3700]">
                <dt>{o.commissionAffiliate}</dt>
                <dd className="m-0 text-right font-bold tabular-nums">{formatFcfa(c.affiliateAmount)}</dd>
                <dt>{o.commissionFee}</dt>
                <dd className="m-0 text-right tabular-nums">{formatFcfa(c.platformFee)}</dd>
                <dt className="border-t border-gold-line pt-1 font-semibold">{o.commissionTotal}</dt>
                <dd className="m-0 border-t border-gold-line pt-1 text-right font-extrabold tabular-nums">
                  {formatFcfa(c.affiliateAmount + c.platformFee)}
                </dd>
              </dl>
            </section>
          ) : (
            <Notice tone="info">{o.noAffiliate}</Notice>
          )}

          <section aria-labelledby="timeline-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
            <h2 id="timeline-title" className="m-0 text-[17px] font-extrabold">
              {o.timeline}
            </h2>
            {order.status === "CANCELLED" && order.cancelledAt ? (
              <p className="m-0 text-sm font-semibold text-muted">{o.cancelledOn(formatDate(order.cancelledAt))}</p>
            ) : null}
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {ORDER_STEPS.map((step, i) => {
                const done = i <= reached;
                const date = dates[step];
                return (
                  <li key={step} className="flex items-center gap-3 text-sm">
                    <span
                      className={`size-3 flex-none rounded-full ${done ? "bg-wa" : "border-2 border-line-strong"}`}
                      aria-hidden="true"
                    />
                    <span className={done ? "font-semibold" : "text-muted"}>{o.steps[step]}</span>
                    {done && date ? <span className="ml-auto text-xs text-muted">{formatDateTime(date)}</span> : null}
                    <span className="sr-only">{done ? "(fait)" : "(à venir)"}</span>
                  </li>
                );
              })}
            </ol>
            {order.status === "DISPUTED" ? (
              <Notice tone="danger">
                {o.disputed}
                {order.disputes[0] ? (
                  <span className="mt-1 block">
                    {o.disputeReason} : « {order.disputes[0].reason} »
                  </span>
                ) : null}
              </Notice>
            ) : null}
          </section>

          <OrderActions orderId={order.id} actions={shopActions(order.status)} />
        </div>
      </div>
    </div>
  );
}
