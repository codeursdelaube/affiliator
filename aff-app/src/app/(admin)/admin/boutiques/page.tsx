import type { Metadata } from "next";
import Link from "next/link";
import { FilterPills } from "@/components/ui/FilterPills";
import { formatDate, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { formatPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getAdminShops, parseShopFilter, SHOP_FILTERS, type ShopFilter } from "@/server/admin/queries";
import { shopStatusAction, verifyShopAction } from "../actions";
import { AdminForm } from "../AdminForm";
import { AdminSearch, PageTitle, Pill, queryString } from "../AdminUi";

export const metadata: Metadata = { title: "Boutiques" };

const s = t.admin.shops;

/** Boutiques : vérification (badge), suspension, solde du portefeuille. */
export default async function AdminShopsPage({ searchParams }: PageProps<"/admin/boutiques">) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const filter = parseShopFilter(sp.filtre);
  const q = queryString(sp, "q");
  const shops = await getAdminShops(filter, q);
  const href = (f: ShopFilter) => {
    const params = new URLSearchParams();
    if (f !== "toutes") params.set("filtre", f);
    if (q) params.set("q", q);
    const str = params.toString();
    return str ? `/admin/boutiques?${str}` : "/admin/boutiques";
  };

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title={s.title} />
      <AdminSearch
        action="/admin/boutiques"
        q={q}
        placeholder={s.searchPlaceholder}
        hidden={filter !== "toutes" ? { filtre: filter } : {}}
      />
      <FilterPills
        label={s.title}
        items={SHOP_FILTERS.map((f) => ({ href: href(f), label: s.filters[f], active: f === filter }))}
      />
      {shops.length === 0 ? (
        <p className="m-0 text-sm text-text-2">{t.admin.common.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {shops.map((shop) => (
            <li key={shop.id} className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 md:flex-row md:items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[17px]">{shop.name}</strong>
                  {shop.verified ? <Pill tone="green">{s.verified}</Pill> : <Pill tone="gold">{s.notVerified}</Pill>}
                  {shop.status !== "ACTIVE" ? <Pill tone="danger">{s.suspended}</Pill> : null}
                </div>
                <span className="text-sm text-text-2">
                  {s.owner} : {shop.owner.fullName}
                  {shop.owner.phone ? ` · ${formatPhone(shop.owner.phone)}` : ""}
                  {shop.city ? ` · ${shop.city}` : ""}
                </span>
                <span className="text-xs text-muted">
                  {s.stats(shop._count.products, shop._count.orders)} · {s.balance} {formatFcfa(shop.balance)} ·{" "}
                  {formatDate(shop.createdAt)}
                </span>
                {shop.status === "ACTIVE" ? (
                  <Link href={`/b/${shop.slug}`} className="self-start text-sm font-semibold" target="_blank">
                    {s.storefront}
                  </Link>
                ) : null}
              </div>
              <div className="flex flex-col gap-2 md:w-[300px]">
                <AdminForm
                  action={verifyShopAction}
                  fields={{ shopId: shop.id, verified: shop.verified ? "false" : "true" }}
                  label={shop.verified ? s.unverify : s.verify}
                  variant={shop.verified ? "ghost" : "primary"}
                />
                {shop.status === "ACTIVE" ? (
                  <AdminForm
                    action={shopStatusAction}
                    fields={{ shopId: shop.id, status: "SUSPENDED" }}
                    label={s.suspend}
                    variant="danger-outline"
                    confirm={s.suspendConfirm}
                    reason
                    reasonPlaceholder={t.admin.common.reasonPlaceholder}
                  />
                ) : (
                  <AdminForm
                    action={shopStatusAction}
                    fields={{ shopId: shop.id, status: "ACTIVE", reason: "" }}
                    label={s.reactivate}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
