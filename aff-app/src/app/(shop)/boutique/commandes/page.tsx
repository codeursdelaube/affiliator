import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Search, SquareCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterPills } from "@/components/ui/FilterPills";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { formatFcfa, formatRelative } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { shopActions } from "@/lib/orders";
import { getShopOrders, ORDER_FILTERS, parseOrderFilter, type OrderFilter } from "@/server/shop/orders";
import { requireShop } from "@/server/shop/queries";
import { OrderActions } from "./OrderActions";

export const metadata: Metadata = { title: "Commandes" };

const o = t.shop.orders;

/** Commandes de la boutique : vue e-commerce moderne avec recherche, filtres et actions rapides. */
export default async function ShopOrdersPage({ searchParams }: PageProps<"/boutique/commandes">) {
  const { shop } = await requireShop();
  const sp = await searchParams;
  const filter = parseOrderFilter(sp.statut);
  const q = typeof sp.q === "string" ? sp.q : "";
  const { rows, counts } = await getShopOrders(shop.id, filter, q);

  const href = (f: OrderFilter) => {
    const params = new URLSearchParams();
    if (f !== "toutes") params.set("statut", f);
    if (q) params.set("q", q);
    const s = params.toString();
    return s ? `/boutique/commandes?${s}` : "/boutique/commandes";
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
          {o.title}
        </h1>
        <p className="m-0 text-sm text-muted">{o.intro}</p>
      </div>

      <form role="search" action="/boutique/commandes" className="flex gap-2">
        {filter !== "toutes" ? <input type="hidden" name="statut" value={filter} /> : null}
        <label htmlFor="q" className="sr-only">
          {o.search}
        </label>
        <div className="relative flex-1">
          <Search
            size={18}
            strokeWidth={2.2}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input id="q" name="q" type="search" defaultValue={q} placeholder={o.search} className="field pl-11" />
        </div>
        <button type="submit" className="sr-only">
          {o.searchSubmit}
        </button>
      </form>

      <FilterPills
        label={o.title}
        items={(Object.keys(ORDER_FILTERS) as OrderFilter[]).map((f) => ({
          href: href(f),
          label: o.filters[f],
          count: counts[f],
          active: f === filter,
        }))}
      />

      {rows.length === 0 ? (
        <EmptyState icon={SquareCheck} title={o.emptyTitle} text={o.emptyText} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map((order) => {
            const affiliate = order.link?.affiliate.fullName;
            return (
              <li
                key={order.id}
                className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:flex-row sm:items-center sm:gap-4"
              >
                <Link
                  href={`/boutique/commandes/${order.id}`}
                  className="flex min-w-0 flex-1 flex-col gap-1 text-text no-underline"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="truncate text-[15px] font-bold">
                      {order.product.title} × {order.quantity}
                    </strong>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <span className="truncate text-[13px] text-muted">
                    <span className="font-mono font-semibold text-text-2">{order.number}</span> ·{" "}
                    {[order.customerName, order.customerCity].filter(Boolean).join(", ")} ·{" "}
                    {formatRelative(order.createdAt)}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                    <span>{affiliate ? `${t.shop.via} ${affiliate.split(" ")[0]}` : t.shop.noAffiliate}</span>
                    {order.commission ? (
                      <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-gold-ink tabular-nums">
                        {t.common.commission} {formatFcfa(order.commission.affiliateAmount)}
                      </span>
                    ) : null}
                  </span>
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-3 sm:flex-nowrap sm:border-t-0 sm:pt-0">
                  <strong className="font-display text-lg font-extrabold text-green-dark tabular-nums sm:text-right">
                    {formatFcfa(order.unitPrice * order.quantity)}
                  </strong>
                  <div className="flex items-center gap-2">
                    <OrderActions orderId={order.id} actions={shopActions(order.status)} compact />
                    <Link
                      href={`/boutique/commandes/${order.id}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-bg px-3 text-sm font-semibold text-green-dark no-underline transition-colors hover:bg-wa-soft"
                    >
                      {o.open}
                      <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
