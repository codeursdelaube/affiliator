import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, LayoutGrid, MapPin, Search, ShoppingBag } from "lucide-react";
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{c.title}</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-wa-soft px-3 py-1 text-xs font-bold text-green-dark">
              <MapPin size={13} strokeWidth={2.3} aria-hidden="true" />
              {c.countryOnly(country.name)}
            </span>
          </div>
          <p className="m-0 text-sm text-muted">{c.intro}</p>
        </div>

        <nav
          aria-label="Affichage"
          className="inline-flex rounded-xl border border-line bg-surface p-1"
        >
          <Link
            href={href({ vue: "liste" })}
            aria-current={view === "liste" ? "page" : undefined}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold no-underline ${
              view === "liste" ? "bg-green-dark text-white" : "text-text-2 hover:bg-bg"
            }`}
          >
            <LayoutGrid size={16} strokeWidth={2.2} aria-hidden="true" />
            {c.viewList}
          </Link>
          <Link
            href={href({ vue: "carte" })}
            aria-current={view === "carte" ? "page" : undefined}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold no-underline ${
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
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              maxLength={60}
              placeholder={c.search}
              className="field"
            />
            <button
              type="submit"
              aria-label={c.searchButton}
              className={buttonClass("primary", "md", "min-h-14 w-14 px-0")}
            >
              <Search size={20} strokeWidth={2.2} aria-hidden="true" />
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted">{c.count(items.length)}</span>
            <nav aria-label={c.sortLabel} className="flex flex-wrap gap-1.5 text-sm">
              {CATALOG_SORTS.map((s) => (
                <Link
                  key={s}
                  href={href({ tri: s })}
                  aria-current={s === sort ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 no-underline ${s === sort ? "bg-wa-soft font-semibold text-green-dark" : "text-text-2 hover:bg-surface"}`}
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
            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-3 xl:grid-cols-4">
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
    <article className="flex h-full flex-col gap-2.5 rounded-[18px] border border-line bg-surface p-2.5">
      <Link href={kit} tabIndex={-1} aria-hidden="true">
        <ProductThumb
          url={item.images[0]?.url}
          alt=""
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw"
          priority={priority}
        />
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 px-1">
        <Link
          href={kit}
          className="line-clamp-2 text-[15px] leading-snug font-semibold text-text no-underline"
        >
          {item.title}
        </Link>
        <strong className="text-[15px] text-green-dark">{formatFcfa(item.price)}</strong>
        <EarnBadge amount={item.earn} size="sm" />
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
          {trust.validatedRate !== null ? c.trustRate(trust.validatedRate) : c.trustNew}
        </span>
        {!item.available ? <span className="text-xs font-semibold text-danger">{c.outOfStock}</span> : null}
      </div>
      <div className="px-1 pb-1">
        {action === "share" ? (
          <ButtonLink href={kit} variant="whatsapp" size="sm" className="w-full">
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
          <span className="flex min-h-9 items-center justify-center rounded-[10px] bg-divider text-sm font-semibold text-muted">
            {action === "pending" ? c.pending : c.blocked}
          </span>
        )}
      </div>
    </article>
  );
}
