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
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{p.title}</h1>
          <span className="text-sm text-muted">{p.count(products.length)}</span>
        </div>
        {products.length > 0 ? (
          <ButtonLink href="/boutique/produits/nouveau">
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
        <ul className="m-0 grid grid-cols-1 list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => {
            const category = PRODUCT_CATEGORIES.find((c) => c.slug === product.category)?.label;
            const earn =
              program && product.inProgram
                ? computeCommission(program, product.price, 1, settings.platformRateBps).affiliateAmount
                : null;
            return (
              <li
                key={product.id}
                className={`flex gap-3.5 rounded-[18px] border border-line bg-surface p-3.5 ${product.id === sp.nouveau ? "ring-2 ring-wa" : ""}`}
              >
                <Link href={`/boutique/produits/${product.id}`} className="w-24 flex-none" tabIndex={-1}>
                  <ProductThumb url={product.images[0]?.url} alt="" sizes="96px" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Link
                    href={`/boutique/produits/${product.id}`}
                    className="truncate text-[15px] font-bold text-text no-underline hover:text-green-dark"
                  >
                    {product.title}
                  </Link>
                  <span className="font-display text-lg font-extrabold text-green-dark">
                    {formatFcfa(product.price)}
                  </span>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {category ? <span className="rounded-md bg-bg px-2 py-0.5 text-muted">{category}</span> : null}
                    {!product.visible ? (
                      <span className="rounded-md bg-[#eef1ed] px-2 py-0.5 font-semibold text-muted">{p.hidden}</span>
                    ) : null}
                    {product.blockedAt ? (
                      <span
                        className="rounded-md bg-danger-soft px-2 py-0.5 font-semibold text-danger"
                        title={product.blockReason ?? undefined}
                      >
                        {p.blocked}
                      </span>
                    ) : null}
                    {!product.available ? (
                      <span className="rounded-md bg-danger-soft px-2 py-0.5 font-semibold text-danger">
                        {p.outOfStock}
                      </span>
                    ) : null}
                    {earn !== null ? (
                      <span className="rounded-md bg-gold-soft px-2 py-0.5 font-semibold text-gold-ink">
                        {p.earn(formatFcfa(earn))}
                      </span>
                    ) : (
                      <span className="rounded-md bg-bg px-2 py-0.5 text-muted">{p.notInProgram}</span>
                    )}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1 pt-1">
                    <ToggleButton
                      productId={product.id}
                      field="visible"
                      on={product.visible}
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
                      className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-semibold text-green-dark no-underline hover:bg-bg"
                    >
                      <Pencil size={15} strokeWidth={2.2} aria-hidden="true" />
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
  labelOn,
  labelOff,
  IconOn,
  IconOff,
}: {
  productId: string;
  field: "visible" | "inProgram";
  on: boolean;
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
        title={on ? labelOn : labelOff}
        aria-label={on ? labelOn : labelOff}
        aria-pressed={on}
        className={`flex size-9 items-center justify-center rounded-[10px] border-[1.5px] ${on ? "border-wa-line bg-wa-tint text-green-dark" : "border-line-strong text-muted"}`}
      >
        <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </form>
  );
}
