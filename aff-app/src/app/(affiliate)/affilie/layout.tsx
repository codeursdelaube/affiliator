import { AreaShell } from "@/components/nav/AreaShell";
import { t } from "@/lib/i18n/fr";

export default function AffiliateLayout({ children }: LayoutProps<"/affilie">) {
  return (
    <AreaShell
      role="AFFILIATE"
      root="/affilie"
      nav={t.areas.affiliateSideNav}
      bottomNav={t.areas.affiliateNav}
      accountHref="/affilie/profil"
    >
      {children}
    </AreaShell>
  );
}
