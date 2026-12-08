import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { getShopTrust } from "@/server/shop/queries";

/**
 * Lectures publiques (vitrine, page produit), mises en cache et invalidées par le tag `shop:<slug>`
 * à chaque modification de la boutique, de ses produits ou de son programme.
 * Seules les boutiques actives et les produits visibles sont servis.
 */
export async function getPublicShop(slug: string) {
  "use cache";
  cacheTag(`shop:${slug}`);
  cacheLife("hours");
  const shop = await db.shop.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      logoUrl: true,
      description: true,
      city: true,
      whatsapp: true,
      verified: true,
      status: true,
      products: {
        where: { visible: true, blockedAt: null },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          price: true,
          available: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });
  if (!shop || shop.status !== "ACTIVE") return null;
  const trust = await getShopTrust(shop.id);
  return { ...shop, trust };
}

export async function getPublicProduct(slug: string, productId: string) {
  "use cache";
  cacheTag(`shop:${slug}`);
  cacheLife("hours");
  const product = await db.product.findFirst({
    where: { id: productId, visible: true, blockedAt: null, shop: { slug, status: "ACTIVE" } },
    select: {
      id: true,
      title: true,
      description: true,
      price: true,
      available: true,
      images: { orderBy: { position: "asc" }, select: { url: true } },
      shop: {
        select: {
          id: true,
          slug: true,
          name: true,
          logoUrl: true,
          whatsapp: true,
          verified: true,
          city: true,
        },
      },
    },
  });
  if (!product) return null;
  const trust = await getShopTrust(product.shop.id);
  return { ...product, trust };
}
