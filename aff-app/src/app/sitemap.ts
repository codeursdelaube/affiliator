import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { SITE_URL } from "@/lib/site";
import { db } from "@/server/db";

/** Pages publiques + vitrines actives et leurs produits visibles (régénéré toutes les heures). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const pages = ["", "/charte", "/conditions", "/confidentialite", "/contact"].map((path) => ({
    url: `${SITE_URL}${path}`,
  }));
  const shops = await db.shop.findMany({
    where: { status: "ACTIVE" },
    select: {
      slug: true,
      updatedAt: true,
      products: { where: { visible: true, blockedAt: null }, select: { id: true, updatedAt: true }, take: 500 },
    },
    take: 2000,
  });
  return [
    ...pages,
    ...shops.flatMap((shop) => [
      { url: `${SITE_URL}/b/${shop.slug}`, lastModified: shop.updatedAt },
      ...shop.products.map((p) => ({ url: `${SITE_URL}/b/${shop.slug}/${p.id}`, lastModified: p.updatedAt })),
    ]),
  ];
}
