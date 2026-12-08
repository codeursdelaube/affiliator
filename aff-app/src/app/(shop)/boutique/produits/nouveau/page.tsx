import type { Metadata } from "next";
import { BackLink } from "@/components/ui/BackLink";
import { t } from "@/lib/i18n/fr";
import { getSettings } from "@/server/settings";
import { requireShop } from "@/server/shop/queries";
import { ProductForm } from "../ProductForm";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProductPage() {
  const { shop } = await requireShop();
  const settings = await getSettings();
  const program = shop.program?.active ? shop.program : null;
  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/boutique/produits">{t.shop.products.back}</BackLink>
      <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{t.shop.products.newTitle}</h1>
      <ProductForm
        rule={program ? { type: program.type, value: program.value } : null}
        platformRateBps={settings.platformRateBps}
        initial={{
          title: "",
          description: "",
          price: "",
          category: "",
          available: true,
          visible: true,
          inProgram: true,
          images: [],
        }}
      />
    </div>
  );
}
