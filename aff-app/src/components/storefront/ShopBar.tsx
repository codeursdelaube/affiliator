import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import type { TrustSummary } from "@/lib/trust";

/** Barre boutique (canevas ProduitClient) : logo, nom, badge vérifiée, note de confiance. */
export function ShopBar({
  shop,
  trust,
  showStorefrontLink,
}: {
  shop: { slug: string; name: string; logoUrl: string | null; verified: boolean; city: string | null };
  trust: TrustSummary;
  showStorefrontLink?: boolean;
}) {
  const initials = shop.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1100px] items-center gap-3 px-4 py-3 sm:px-6">
        {shop.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo déjà redimensionné (512px)
          <img src={shop.logoUrl} alt="" className="size-11 flex-none rounded-xl object-cover" />
        ) : (
          <span
            className="flex size-11 flex-none items-center justify-center rounded-xl bg-green-dark font-extrabold text-white"
            aria-hidden="true"
          >
            {initials}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-1.5">
            <strong className="truncate text-base">{shop.name}</strong>
            {shop.verified ? (
              <BadgeCheck size={18} strokeWidth={2} className="flex-none text-green-dark" aria-label="Boutique vérifiée" />
            ) : null}
          </span>
          <span className="truncate text-[13px] text-muted">
            {trust.validatedRate !== null ? `${trust.validatedRate} % de commandes validées` : "Nouvelle boutique"}
            {shop.city ? ` · ${shop.city}` : ""}
          </span>
        </div>
        {showStorefrontLink ? (
          <Link href={`/b/${shop.slug}`} className="flex-none text-sm font-semibold">
            Voir la vitrine
          </Link>
        ) : null}
      </div>
    </header>
  );
}
