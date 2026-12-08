import type { Metadata } from "next";
import { ShoppingBag } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";

export const metadata: Metadata = { title: "Accueil affilié" };

/** Tableau de bord affilié — contenu complet en phase 4 (catalogue, liens) et 6 (gains). */
export default async function AffiliateHomePage() {
  const profile = await requireRole("AFFILIATE");
  const firstName = profile.fullName.split(" ")[0];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">
          {t.areas.hello}, {firstName}
        </h1>
        {profile.promoCode ? (
          <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-gold-ink">
            Code promo : {profile.promoCode}
          </span>
        ) : null}
      </div>
      <EmptyState
        icon={ShoppingBag}
        title="Pas encore de produit partagé"
        text="Choisis un produit dans le catalogue : la commission est affichée avant de partager."
        action={<ButtonLink href="/affilie/catalogue">Voir le catalogue</ButtonLink>}
      />
    </div>
  );
}
