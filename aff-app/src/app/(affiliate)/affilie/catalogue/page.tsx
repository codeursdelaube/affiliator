import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, LayoutGrid, MapPin, MessageCircle, Search, ShoppingBag } from "lucide-react";
import { ShopsMap } from "@/components/affiliate/ShopsMap";
import { buttonClass, ButtonLink } from "@/components/ui/Button";
import { EarnBadge } from "@/components/ui/EarnBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterPills } from "@/components/ui/FilterPills";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { PRODUCT_CATEGORIES } from "@/config/settings";
import { catalogAction, CATALOG_SORTS, parseCatalogSort, type CatalogSort } from "@/lib/affiliate";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { countryOfPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getCatalog, getCatalogShopsForMap, type CatalogItem } from "@/server/affiliate/queries";
import { joinProgramAction } from "./actions";

export const metadata: Metadata = { title: "Catalogue" };

const c = t.affiliate.catalog;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function CatalogPage({ searchParams }: PageProps<"/affilie/catalogue">) {
  const profile = await requireRole("AFFILIATE");
  const country = countryOfPhone(profile.phone);
  const sp = await searchParams;
  const view = one(sp.vue) === "carte" ? "carte" : "liste";
  const q = one(sp.q)?.trim().slice(0, 60) || undefined;
  const category = PRODUCT_CATEGORIES.some((x) => x.slug === one(sp.cat)) ? one(sp.cat) : undefined;
  const sort = parseCatalogSort(one(sp.tri));
  const [items, mapShops] = await Promise.all([
    view === "liste" ? getCatalog(profile.id, { q, category, sort, countryDial: country.dial }) : Promise.resolve([]),
    view === "carte" ? getCatalogShopsForMap(profile.id, country.code) : Promise.resolve([]),
  ]);

  const href = (next: { cat?: string; tri?: CatalogSort; vue?: "liste" | "carte" }) => {
    const params = new URLSearchParams();
    const vue = next.vue ?? view;
    if (vue === "carte") {
      params.set("vue", "carte");
    } else {
      if (q) params.set("q", q);
      const cat = "cat" in next ? next.cat : category;
      if (cat) params.set("cat", cat);
      const tri = next.tri ?? sort;
      if (tri !== "commission") params.set("tri", tri);
    }
    const s = params.toString();
    return s ? `/affilie/catalogue?${s}` : "/affilie/catalogue";
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
              {c.title}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-wa-soft px-3 py-1 text-xs font-bold text-green-dark">
              <MapPin size={13} strokeWidth={2.3} aria-hidden="true" />
              {c.countryOnly(country.name)}
            </span>
          </div>
          <p className="m-0 text-sm text-muted">{c.intro}</p>
        </div>

        <nav
          aria-label="Affichage"
          className="inline-flex rounded-2xl border border-line bg-surface p-1"
        >
          <Link
            href={href({ vue: "liste" })}
            aria-current={view === "liste" ? "page" : undefined}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold no-underline transition-colors ${
              view === "liste" ? "bg-green-dark text-white" : "text-text-2 hover:bg-bg"
            }`}
          >
            <LayoutGrid size={16} strokeWidth={2.2} aria-hidden="true" />
            {c.viewList}
          </Link>
          <Link
            href={href({ vue: "carte" })}
            aria-current={view === "carte" ? "page" : undefined}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold no-underline transition-colors ${
              view === "carte" ? "bg-green-dark text-white" : "text-text-2 hover:bg-bg"
            }`}
          >
            <MapPin size={16} strokeWidth={2.2} aria-hidden="true" />
            {c.viewMap}
          </Link>
        </nav>
      </div>

      {view === "carte" ? (
        <ShopsMap shops={mapShops} countryCode={country.code} countryName={country.name} />
      ) : (
        <>
          <form role="search" action="/affilie/catalogue" className="flex gap-2">
            {category ? <input type="hidden" name="cat" value={category} /> : null}
            {sort !== "commission" ? <input type="hidden" name="tri" value={sort} /> : null}
            <label htmlFor="q" className="sr-only">
              {c.search}
            </label>
            <div className="relative flex-1">
              <Search
                size={18}
                strokeWidth={2.2}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={q}
                maxLength={60}
                placeholder={c.search}
                className="field pl-11"
              />
            </div>
            <button
              type="submit"
              aria-label={c.searchButton}
              className={buttonClass("primary", "md", "min-h-14 px-5 font-bold")}
            >
              <span className="hidden sm:inline">{c.searchButton}</span>
              <Search size={18} strokeWidth={2.2} className="sm:hidden" aria-hidden="true" />
            </button>
          </form>

          <FilterPills
            label={c.categories}
            items={[
              { href: href({ cat: undefined }), label: c.all, active: !category },
              ...PRODUCT_CATEGORIES.map((x) => ({
                href: href({ cat: x.slug }),
                label: x.label,
                active: x.slug === category,
              })),
            ]}
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line pb-3">
            <span className="text-sm font-medium text-muted">{c.count(items.length)}</span>
            <nav aria-label={c.sortLabel} className="flex flex-wrap gap-1.5 text-sm">
              {CATALOG_SORTS.map((s) => (
                <Link
                  key={s}
                  href={href({ tri: s })}
                  aria-current={s === sort ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 no-underline transition-colors ${
                    s === sort ? "bg-wa-soft font-semibold text-green-dark" : "text-text-2 hover:bg-surface"
                  }`}
                >
                  {c.sorts[s]}
                </Link>
              ))}
            </nav>
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title={q || category ? c.emptySearch : c.emptyTitle}
              text={q || category ? "" : c.emptyText}
              action={q || category ? <ButtonLink href="/affilie/catalogue">{c.reset}</ButtonLink> : undefined}
            />
          ) : (
            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {items.map((item, i) => (
                <li key={item.id}>
                  <CatalogCard item={item} priority={i < 4} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function CatalogCard({ item, priority }: { item: CatalogItem; priority: boolean }) {
  const action = catalogAction(item.membership);
  const kit = `/affilie/catalogue/${item.id}`;
  const { trust } = item.shop;
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[20px] border border-line bg-surface transition-colors hover:border-line-strong">
      <Link href={kit} tabIndex={-1} aria-hidden="true" className="block p-2 pb-0">
        <ProductThumb
          url={item.images[0]?.url}
          alt=""
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw"
          priority={priority}
          zoom
          overlay={
            <>
              {!item.available ? (
                <span className="absolute top-2 left-2 rounded-full bg-danger-soft px-2.5 py-0.5 text-[11px] font-bold text-danger">
                  {c.outOfStock}
                </span>
              ) : null}
              <div className="absolute right-2 bottom-2 left-2 flex justify-start">
                <EarnBadge amount={item.earn} size="sm" />
              </div>
            </>
          }
        />
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link
          href={kit}
          className="line-clamp-2 text-[14px] leading-snug font-semibold text-text no-underline hover:text-green-dark sm:text-[15px]"
        >
          {item.title}
        </Link>
        <strong className="font-display text-[17px] leading-tight font-extrabold text-green-dark tabular-nums sm:text-[18px]">
          {formatFcfa(item.price)}
        </strong>
        <span className="flex flex-wrap items-center gap-1 text-xs text-muted">
          <span className="truncate font-semibold text-text-2">{item.shop.name}</span>
          {item.shop.verified ? (
            <BadgeCheck
              size={14}
              strokeWidth={2.2}
              className="flex-none text-green-dark"
              aria-label={c.verified}
            />
          ) : null}
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">
            {trust.validatedRate !== null ? c.trustRate(trust.validatedRate) : c.trustNew}
          </span>
        </span>
        <div className="mt-auto pt-2.5">
          {action === "share" ? (
            <ButtonLink href={kit} variant="whatsapp" size="sm" className="w-full">
              <MessageCircle size={15} strokeWidth={2.3} aria-hidden="true" />
              {c.share}
            </ButtonLink>
          ) : action === "join" ? (
            <form action={joinProgramAction}>
              <input type="hidden" name="productId" value={item.id} />
              <button type="submit" className={buttonClass("primary", "sm", "w-full")}>
                {c.join}
              </button>
              {item.requiresApproval ? (
                <span className="mt-1 block text-center text-[11px] text-muted">{c.approval}</span>
              ) : null}
            </form>
          ) : (
            <span className="flex min-h-9 items-center justify-center rounded-[10px] bg-divider text-xs font-semibold text-muted sm:text-sm">
              {action === "pending" ? c.pending : c.blocked}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
