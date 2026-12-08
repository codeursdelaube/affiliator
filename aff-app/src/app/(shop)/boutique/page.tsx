import type { Metadata } from "next";
import { ShoppingBag } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Tableau de bord boutique" };

/** Tableau de bord boutique — contenu complet en phase 3 (vitrine, produits) et suivantes. */
export default async function ShopHomePage() {
  const profile = await requireRole("SHOP");
  const shop = await db.shop.findUnique({ where: { ownerId: profile.id }, select: { name: true } });
  return (
    <div className="flex flex-col gap-5">
      <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">
        {t.areas.hello}, {profile.fullName.split(" ")[0]}
      </h1>
      {shop ? (
        <p className="m-0 text-text-2">
          Boutique : <strong>{shop.name}</strong>
        </p>
      ) : (
        <EmptyState
          icon={ShoppingBag}
          title="Crée ta vitrine"
          text="Nom, logo, numéro WhatsApp : ta boutique est prête en quelques minutes, depuis ton téléphone."
          action={<ButtonLink href="/boutique/parametres">Créer ma boutique</ButtonLink>}
        />
      )}
    </div>
  );
}
