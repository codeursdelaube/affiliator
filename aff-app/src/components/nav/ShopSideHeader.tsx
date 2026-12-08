import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/lib/i18n/fr";
import { getCurrentProfile } from "@/server/auth";
import { getOwnShop } from "@/server/shop/queries";

/** En-tête du menu boutique (canevas) : logo ou initiales de la boutique, nom, « Espace boutique ». */
export function ShopSideHeader() {
  return (
    <Suspense fallback={<Logo href="/boutique" />}>
      <ShopIdentity />
    </Suspense>
  );
}

async function ShopIdentity() {
  const profile = await getCurrentProfile();
  const shop = profile ? await getOwnShop(profile.id) : null;
  if (!shop) return <Logo href="/boutique" />;
  const initials = shop.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  return (
    <Link href="/boutique" className="flex items-center gap-2.5 text-text no-underline">
      {shop.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- petit logo, déjà redimensionné à l'envoi
        <img src={shop.logoUrl} alt="" className="size-10 flex-none rounded-xl object-cover" />
      ) : (
        <span
          className="flex size-10 flex-none items-center justify-center rounded-xl bg-green-dark font-extrabold text-white"
          aria-hidden="true"
        >
          {initials}
        </span>
      )}
      <span className="flex min-w-0 flex-col">
        <strong className="truncate text-[15px]">{shop.name}</strong>
        <span className="text-xs text-muted">{t.shop.space}</span>
      </span>
    </Link>
  );
}
