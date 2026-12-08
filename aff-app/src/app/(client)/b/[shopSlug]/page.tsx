import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShopBar } from "@/components/storefront/ShopBar";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { APP_NAME } from "@/config/settings";
import { formatFcfa } from "@/lib/format";
import { formatDelay } from "@/lib/trust";
import { getPublicShop } from "@/server/public/storefront";

export async function generateMetadata({ params }: PageProps<"/b/[shopSlug]">): Promise<Metadata> {
  const { shopSlug } = await params;
  const shop = await getPublicShop(shopSlug);
  if (!shop) return { title: "Boutique introuvable" };
  const image = shop.logoUrl ?? shop.products[0]?.images[0]?.url;
  return {
    title: shop.name,
    description: shop.description ?? `Les produits de ${shop.name} sur ${APP_NAME}.`,
    openGraph: { title: shop.name, description: shop.description ?? undefined, images: image ? [image] : [] },
  };
}

/** Vitrine publique d'une boutique : en-tête + note de confiance, grille 2 (mobile) / 4 (ordinateur). */
export default function StorefrontPage({ params }: PageProps<"/b/[shopSlug]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <Storefront params={params} />
    </Suspense>
  );
}

async function Storefront({ params }: { params: PageProps<"/b/[shopSlug]">["params"] }) {
  const { shopSlug } = await params;
  const shop = await getPublicShop(shopSlug);
  if (!shop) notFound();
  const { trust } = shop;

  return (
    <div className="min-h-screen bg-bg">
      <ShopBar shop={shop} trust={trust} />
      <main className="mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-6 sm:px-6">
        {shop.description || !trust.isNew ? (
          <section className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
            {shop.description ? <p className="m-0 text-[15px] whitespace-pre-line text-text-2">{shop.description}</p> : null}
            {!trust.isNew ? (
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[13px]">
                <li className="rounded-lg bg-gold-soft px-2.5 py-1 font-semibold text-gold-ink">
                  {trust.validatedRate} % de commandes validées
                </li>
                {trust.avgConfirmHours !== null ? (
                  <li className="rounded-lg bg-bg px-2.5 py-1 text-text-2">
                    Confirme en {formatDelay(trust.avgConfirmHours)} en moyenne
                  </li>
                ) : null}
                <li className="rounded-lg bg-bg px-2.5 py-1 text-text-2">
                  {trust.disputes} litige{trust.disputes > 1 ? "s" : ""}
                </li>
              </ul>
            ) : null}
          </section>
        ) : null}

        <h1 className="m-0 text-[22px] font-extrabold">Produits</h1>
        {shop.products.length === 0 ? (
          <p className="m-0 text-text-2">Cette boutique n&rsquo;a pas encore publié de produit.</p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-4">
            {shop.products.map((product, i) => (
              <li key={product.id}>
                <Link
                  href={`/b/${shop.slug}/${product.id}`}
                  className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-2.5 text-text no-underline hover:border-line-strong"
                >
                  <ProductThumb
                    url={product.images[0]?.url}
                    alt={product.title}
                    sizes="(min-width: 768px) 25vw, 50vw"
                    priority={i < 4}
                  />
                  <span className="line-clamp-2 text-sm font-semibold">{product.title}</span>
                  <span className="mt-auto font-display text-base font-extrabold text-green-dark">
                    {formatFcfa(product.price)}
                  </span>
                  {!product.available ? <span className="text-xs font-semibold text-danger">Rupture de stock</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
