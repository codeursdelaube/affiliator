import type { Metadata } from "next";
import Link from "next/link";
import { Eye, EyeOff, Link2, Link2Off, Pencil, Plus, ShoppingBag } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { PRODUCT_CATEGORIES } from "@/config/settings";
import { computeCommission } from "@/lib/commission";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { requireShop } from "@/server/shop/queries";
import { toggleProductAction } from "./actions";

export const metadata: Metadata = { title: "Produits" };

const p = t.shop.products;

export default async function ProductsPage({ searchParams }: PageProps<"/boutique/produits">) {
  const { shop } = await requireShop();
  const [products, settings, sp] = await Promise.all([
    db.product.findMany({
      where: { shopId: shop.id },
      orderBy: { createdAt: "desc" },
      include: { images: { orderBy: { position: "asc" }, take: 1 } },
    }),
    getSettings(),
    searchParams,
  ]);
  const program = shop.program?.active ? shop.program : null;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
            {p.title}
          </h1>
          <span className="text-sm text-muted">{p.count(products.length)}</span>
        </div>
        {products.length > 0 ? (
          <ButtonLink href="/boutique/produits/nouveau" className="w-full sm:w-auto">
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            {t.shop.addProduct}
          </ButtonLink>
        ) : null}
      </div>

      {sp.archive ? <Notice tone="info" role="status">{p.archived}</Notice> : null}
      {sp.nouveau ? <Notice tone="info" role="status">{p.saved}</Notice> : null}
      {!shop.program ? (
        <Notice tone="money">
          {t.shop.noProgram}{" "}
          <Link href="/boutique/programme" className="font-semibold">
            {t.shop.createProgram}
          </Link>
        </Notice>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={p.emptyTitle}
          text={p.emptyText}
          action={<ButtonLink href="/boutique/produits/nouveau">{p.emptyAction}</ButtonLink>}
        />
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => {
            const category = PRODUCT_CATEGORIES.find((c) => c.slug === product.category)?.label;
            const earn =
              program && product.inProgram
                ? computeCommission(program, product.price, 1, settings.platformRateBps).affiliateAmount
                : null;
            return (
              <li
                key={product.id}
                className={`group flex h-full flex-row gap-3 rounded-[20px] border border-line bg-surface p-2.5 transition-colors hover:border-line-strong sm:flex-col sm:gap-0 sm:overflow-hidden sm:p-0 ${
                  product.id === sp.nouveau ? "ring-2 ring-wa" : ""
                }`}
              >
                <Link
                  href={`/boutique/produits/${product.id}`}
                  className="block w-24 flex-none sm:w-full sm:p-2 sm:pb-0"
                  tabIndex={-1}
                >
                  <ProductThumb
                    url={product.images[0]?.url}
                    alt=""
                    sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 96px"
                    zoom
                    overlay={
                      <div className="hidden sm:block">
                        {product.blockedAt ? (
                          <span
                            className="absolute top-2 left-2 rounded-full bg-danger-soft px-2.5 py-0.5 text-[11px] font-bold text-danger"
                            title={product.blockReason ?? undefined}
                          >
                            {p.blocked}
                          </span>
                        ) : !product.available ? (
                          <span className="absolute top-2 left-2 rounded-full bg-danger-soft px-2.5 py-0.5 text-[11px] font-bold text-danger">
                            {p.outOfStock}
                          </span>
                        ) : !product.visible ? (
                          <span className="absolute top-2 left-2 rounded-full bg-surface/95 px-2.5 py-0.5 text-[11px] font-bold text-muted">
                            {p.hidden}
                          </span>
                        ) : null}
                      </div>
                    }
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/boutique/produits/${product.id}`}
                      className="line-clamp-2 text-[15px] leading-snug font-bold text-text no-underline hover:text-green-dark"
                    >
                      {product.title}
                    </Link>
                  </div>
                  <span className="font-display text-lg leading-tight font-extrabold text-green-dark tabular-nums">
                    {formatFcfa(product.price)}
                  </span>

                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {category ? (
                      <span className="rounded-full bg-bg px-2.5 py-0.5 font-medium text-muted">{category}</span>
                    ) : null}
                    {earn !== null ? (
                      <span className="rounded-full bg-gold-soft px-2.5 py-0.5 font-bold text-gold-ink tabular-nums">
                        {p.earn(formatFcfa(earn))}
                      </span>
                    ) : (
                      <span className="rounded-full bg-bg px-2.5 py-0.5 text-muted">{p.notInProgram}</span>
                    )}
                    <span className="flex flex-wrap gap-1.5 sm:hidden">
                      {!product.visible ? (
                        <span className="rounded-full bg-[#eef1ed] px-2.5 py-0.5 font-semibold text-muted">
                          {p.hidden}
                        </span>
                      ) : null}
                      {product.blockedAt ? (
                        <span
                          className="rounded-full bg-danger-soft px-2.5 py-0.5 font-semibold text-danger"
                          title={product.blockReason ?? undefined}
                        >
                          {p.blocked}
                        </span>
                      ) : null}
                      {!product.available ? (
                        <span className="rounded-full bg-danger-soft px-2.5 py-0.5 font-semibold text-danger">
                          {p.outOfStock}
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center gap-1.5 border-t border-divider pt-2.5 sm:mt-3">
                    <ToggleButton
                      productId={product.id}
                      field="visible"
                      on={product.visible}
                      disabled={!!product.blockedAt}
                      labelOn={`${p.visible} : oui`}
                      labelOff={`${p.visible} : non`}
                      IconOn={Eye}
                      IconOff={EyeOff}
                    />
                    <ToggleButton
                      productId={product.id}
                      field="inProgram"
                      on={product.inProgram}
                      labelOn={`${p.inProgram} : oui`}
                      labelOff={`${p.inProgram} : non`}
                      IconOn={Link2}
                      IconOff={Link2Off}
                    />
                    <Link
                      href={`/boutique/produits/${product.id}`}
                      className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-bg px-3 text-sm font-semibold text-green-dark no-underline transition-colors hover:bg-wa-soft"
                    >
                      <Pencil size={14} strokeWidth={2.2} aria-hidden="true" />
                      {p.edit}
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

function ToggleButton({
  productId,
  field,
  on,
  disabled = false,
  labelOn,
  labelOff,
  IconOn,
  IconOff,
}: {
  productId: string;
  field: "visible" | "inProgram";
  on: boolean;
  disabled?: boolean;
  labelOn: string;
  labelOff: string;
  IconOn: typeof Eye;
  IconOff: typeof Eye;
}) {
  const Icon = on ? IconOn : IconOff;
  return (
    <form action={toggleProductAction}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="field" value={field} />
      <button
        type="submit"
        disabled={disabled}
        title={on ? labelOn : labelOff}
        aria-label={on ? labelOn : labelOff}
        aria-pressed={on}
        className={`flex size-9 items-center justify-center rounded-xl border-[1.5px] transition-colors disabled:pointer-events-none disabled:opacity-45 ${
          on ? "border-wa-line bg-wa-tint text-green-dark hover:bg-wa-soft" : "border-line-strong text-muted hover:bg-bg"
        }`}
      >
        <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </form>
  );
}
