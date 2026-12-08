import type { Metadata } from "next";
import Link from "next/link";
import { Search, SquareCheck } from "lucide-react";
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

/** Commandes de la boutique (canevas Commandes) : recherche, filtres avec compteurs, action contextuelle. */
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{o.title}</h1>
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
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {rows.map((order) => {
            const affiliate = order.link?.affiliate.fullName;
            return (
              <li
                key={order.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-surface p-3.5"
              >
                <Link
                  href={`/boutique/commandes/${order.id}`}
                  className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5 text-text no-underline"
                >
                  <strong className="truncate text-[15px]">
                    {order.product.title} × {order.quantity}
                  </strong>
                  <span className="truncate text-[13px] text-muted">
                    {order.number} · {[order.customerName, order.customerCity].filter(Boolean).join(", ")} ·{" "}
                    {formatRelative(order.createdAt)}
                  </span>
                  <span className="truncate text-[13px] text-muted">
                    {affiliate ? `${t.shop.via} ${affiliate.split(" ")[0]}` : t.shop.noAffiliate}
                    {order.commission ? (
                      <span className="font-semibold text-gold-ink">
                        {" "}
                        · {t.common.commission} {formatFcfa(order.commission.affiliateAmount)}
                      </span>
                    ) : null}
                  </span>
                </Link>
                <div className="flex flex-col items-start gap-1">
                  <strong className="text-[15px] tabular-nums">{formatFcfa(order.unitPrice * order.quantity)}</strong>
                  <OrderStatusBadge status={order.status} />
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <OrderActions orderId={order.id} actions={shopActions(order.status)} compact />
                  <Link href={`/boutique/commandes/${order.id}`} className="text-sm font-semibold">
                    {o.open}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
