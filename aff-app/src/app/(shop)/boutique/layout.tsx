import { AreaShell } from "@/components/nav/AreaShell";
import { ShopSideHeader } from "@/components/nav/ShopSideHeader";
import { t } from "@/lib/i18n/fr";

export default function ShopLayout({ children }: LayoutProps<"/boutique">) {
  return (
    <AreaShell
      role="SHOP"
      root="/boutique"
      nav={t.areas.shopSideNav}
      bottomNav={t.areas.shopNav}
      accountHref="/boutique/compte"
      sideHeader={<ShopSideHeader />}
    >
      {children}
    </AreaShell>
  );
}
