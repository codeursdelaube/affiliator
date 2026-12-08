import { AreaShell } from "@/components/nav/AreaShell";
import { t } from "@/lib/i18n/fr";

export default function ShopLayout({ children }: LayoutProps<"/boutique">) {
  return (
    <AreaShell
      role="SHOP"
      root="/boutique"
      nav={[...t.areas.shopNav, ...t.areas.shopNavMore]}
      bottomNav={t.areas.shopNav}
      accountHref="/boutique/compte"
    >
      {children}
    </AreaShell>
  );
}
