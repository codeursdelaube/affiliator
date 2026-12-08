import { AreaShell } from "@/components/nav/AreaShell";
import { t } from "@/lib/i18n/fr";
import { getAdminBadges } from "@/server/admin/queries";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AreaShell
      role="ADMIN"
      root="/admin"
      nav={t.areas.adminNav}
      accountHref="/admin"
      variant="admin"
      navBadges={getAdminBadges()}
    >
      {children}
    </AreaShell>
  );
}
