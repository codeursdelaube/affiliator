import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { t } from "@/lib/i18n/fr";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { requireShop } from "@/server/shop/queries";
import { deleteProductAction } from "../actions";
import { ProductForm } from "../ProductForm";

export const metadata: Metadata = { title: "Modifier le produit" };

const p = t.shop.products;

export default async function EditProductPage({ params }: PageProps<"/boutique/produits/[id]">) {
  const { shop } = await requireShop();
  const { id } = await params;
  const [product, settings] = await Promise.all([
    // Propriété : on ne cherche que parmi les produits de la boutique connectée.
    db.product.findFirst({
      where: { id, shopId: shop.id },
      include: { images: { orderBy: { position: "asc" } } },
    }),
    getSettings(),
  ]);
  if (!product) notFound();
  const program = shop.program?.active ? shop.program : null;

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/boutique/produits">{p.back}</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{p.editTitle}</h1>
        <form action={deleteProductAction}>
          <input type="hidden" name="productId" value={product.id} />
          <ConfirmSubmit message={p.deleteConfirm} variant="danger-outline" size="sm">
            <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
            {p.delete}
          </ConfirmSubmit>
        </form>
      </div>
      <ProductForm
        rule={program ? { type: program.type, value: program.value } : null}
        platformRateBps={settings.platformRateBps}
        initial={{
          id: product.id,
          title: product.title,
          description: product.description ?? "",
          price: String(product.price),
          category: product.category,
          available: product.available,
          visible: product.visible,
          inProgram: product.inProgram,
          images: product.images.map((i) => ({ id: i.id, url: i.url })),
        }}
      />
    </div>
  );
}
