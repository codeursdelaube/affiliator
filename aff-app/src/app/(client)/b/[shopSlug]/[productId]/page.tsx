import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Suspense } from "react";
import { ShopBar } from "@/components/storefront/ShopBar";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { buttonClass } from "@/components/ui/Button";
import { formatFcfa } from "@/lib/format";
import { getPublicProduct } from "@/server/public/storefront";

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

/**
 * Page produit publique. Phase 3 : présentation + contact WhatsApp de la boutique.
 * Le formulaire de commande et l'attribution arrivent en phase 5.
 */
export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <ProductView params={params} />
    </Suspense>
  );
}

async function ProductView({ params }: { params: Props["params"] }) {
  const { shopSlug, productId } = await params;
  const product = await getPublicProduct(shopSlug, productId);
  if (!product) notFound();
  const message = `Bonjour ${product.shop.name}, je suis intéressé(e) par « ${product.title} » (${formatFcfa(product.price)}).`;
  const wa = `https://wa.me/${product.shop.whatsapp.replace(/^\+/, "")}?text=${encodeURIComponent(message)}`;

  return (
    <div className="min-h-screen bg-bg">
      <ShopBar shop={product.shop} trust={product.trust} showStorefrontLink />
      <main className="mx-auto grid max-w-[1100px] gap-6 px-4 py-6 sm:px-6 md:grid-cols-2">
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
          <h1 className="m-0 text-[26px] leading-tight font-extrabold md:text-[30px]">{product.title}</h1>
          <strong className="font-display text-[28px] text-green-dark">{formatFcfa(product.price)}</strong>
          {!product.available ? <p className="m-0 font-semibold text-danger">Rupture de stock</p> : null}
          {product.description ? (
            <p className="m-0 text-[15px] leading-relaxed whitespace-pre-line text-text-2">{product.description}</p>
          ) : null}
          <a href={wa} className={buttonClass("whatsapp", "lg", "w-full")} rel="noopener">
            <MessageCircle size={20} strokeWidth={2.2} aria-hidden="true" />
            Écrire à la boutique sur WhatsApp
          </a>
          <p className="m-0 text-[13px] text-muted">Tu règles directement avec la boutique.</p>
        </div>
      </main>
    </div>
  );
}
