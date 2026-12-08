import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/lib/i18n/fr";

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-7xl px-4 pt-8 pb-10 text-sm text-base-content/60 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Logo />
          <p>{t.home.footerTagline}</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Liens légaux">
          <Link href="/charte" className="hover:text-primary">
            Charte
          </Link>
          <Link href="/conditions" className="hover:text-primary">
            Conditions
          </Link>
          <Link href="/connexion" className="hover:text-primary">
            {t.common.signIn}
          </Link>
        </nav>
      </div>
      <p className="mt-6 text-xs">
        © {2026} Affiliator. {t.home.footerRights}
      </p>
    </footer>
  );
}
