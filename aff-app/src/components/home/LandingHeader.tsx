import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";

export function LandingHeader() {
  return (
    <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
      <Logo />
      <nav
        aria-label="Navigation principale"
        className="hidden flex-wrap gap-6 text-[15px] font-medium md:flex"
      >
        {t.home.nav.map((item) => (
          <a key={item.href} href={item.href} className="text-nav no-underline hover:text-green-dark">
            {item.label}
          </a>
        ))}
      </nav>
      <div className="flex flex-wrap gap-2.5">
        <span className="hidden sm:contents">
          <ButtonLink href="/connexion" variant="outline">
            {t.common.signIn}
          </ButtonLink>
        </span>
        <ButtonLink href="/connexion" variant="primary">
          {t.home.start}
        </ButtonLink>
      </div>
    </header>
  );
}
