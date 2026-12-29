import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { cache, Suspense } from "react";
import { ShopBar } from "@/components/storefront/ShopBar";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { ATTRIBUTION_COOKIE } from "@/config/settings";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { normalizePromoCode, whatsappTo } from "@/lib/orders";
import { recommendingAffiliate } from "@/server/orders/service";
import { getPublicProduct } from "@/server/public/storefront";
import { OrderForm } from "./OrderForm";
import { ReportForm } from "./ReportForm";

type Props = PageProps<"/b/[shopSlug]/[productId]">;

/** Aperçu WhatsApp : titre, prix formaté, première photo (Open Graph). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shopSlug, productId } = await params;
  const product = await getPublicProduct(shopSlug, productId);
  if (!product) return { title: "Produit introuvable" };
  const title = `${product.title} — ${formatFcfa(product.price)}`;
  const description = product.description?.slice(0, 180) ?? `Chez ${product.shop.name}`;
  const image = product.images[0]?.url;
  return { title, description, openGraph: { title, description, images: image ? [image] : [] } };
}

/** Affilié attribué par le cookie `aff` (lu une fois par requête). */
const getRecommender = cache(async (productId: string) => {
  const jar = await cookies();
  return recommendingAffiliate(jar.get(ATTRIBUTION_COOKIE)?.value ?? null, productId);
});

/** Page produit publique (canevas ProduitClient) : présentation + formulaire de commande. */
export default function ProductPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <ProductView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProductView({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  const [{ shopSlug, productId }, sp] = await Promise.all([params, searchParams]);
  const product = await getPublicProduct(shopSlug, productId);
  if (!product) notFound();
  const affParam = normalizePromoCode(typeof sp.aff === "string" ? sp.aff : null);
  const question = `Bonjour ${product.shop.name}, j'ai une question sur « ${product.title} » (${formatFcfa(product.price)}).`;

  return (
    <div className="min-h-screen bg-bg">
      <ShopBar shop={product.shop} trust={product.trust} showStorefrontLink />
      <main className="mx-auto grid grid-cols-1 max-w-[1100px] gap-6 px-4 py-6 sm:px-6 md:grid-cols-2">
        <div className="flex flex-col gap-2.5">
          <ProductThumb
            url={product.images[0]?.url}
            alt={product.title}
            sizes="(min-width: 768px) 50vw, 100vw"
            priority
            className="rounded-2xl"
          />
          {product.images.length > 1 ? (
            <ul className="m-0 grid list-none grid-cols-5 gap-2 p-0">
              {product.images.slice(1).map((img, i) => (
                <li key={img.url}>
                  <ProductThumb url={img.url} alt={`${product.title}, photo ${i + 2}`} sizes="20vw" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col gap-4">
          <Suspense fallback={null}>
            <RecommendedBadge productId={product.id} />
          </Suspense>
          <h1 className="m-0 text-[26px] leading-tight font-extrabold md:text-[30px]">{product.title}</h1>
          <strong className="font-display text-[28px] text-green-dark">{formatFcfa(product.price)}</strong>
          {product.description ? (
            <p className="m-0 text-[15px] leading-relaxed whitespace-pre-line text-text-2">{product.description}</p>
          ) : null}
          {product.available ? (
            <Suspense
              fallback={
                <OrderForm
                  shopSlug={product.shop.slug}
                  productId={product.id}
                  price={product.price}
                  promoCode={affParam}
                />
              }
            >
              <OrderSection
                shopSlug={product.shop.slug}
                productId={product.id}
                price={product.price}
                affParam={affParam}
              />
            </Suspense>
          ) : (
            <p className="m-0 rounded-[14px] bg-danger-soft p-3.5 font-semibold text-danger">{t.order.unavailable}</p>
          )}
          <a
            href={whatsappTo(product.shop.whatsapp, question)}
            rel="noopener"
            className="flex items-center justify-center gap-2 text-sm font-semibold"
          >
            <MessageCircle size={16} strokeWidth={2.2} aria-hidden="true" />
            Une question ? Écris à la boutique
          </a>
          <ReportForm productId={product.id} />
        </div>
      </main>
    </div>
  );
}

async function RecommendedBadge({ productId }: { productId: string }) {
  const recommender = await getRecommender(productId);
  if (!recommender) return null;
  return (
    <span className="self-start rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-gold-ink">
      {t.order.recommendedBy(recommender.firstName)}
    </span>
  );
}

async function OrderSection({
  shopSlug,
  productId,
  price,
  affParam,
}: {
  shopSlug: string;
  productId: string;
  price: number;
  affParam: string | null;
}) {
  const recommender = await getRecommender(productId);
  return (
    <OrderForm
      shopSlug={shopSlug}
      productId={productId}
      price={price}
      promoCode={affParam ?? recommender?.promoCode ?? null}
    />
  );
}
