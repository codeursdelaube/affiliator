import Link from "next/link";
import { ChevronDown, Search, UserRound } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/lib/i18n/fr";

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center gap-3 lg:flex-nowrap lg:gap-6">
      <Logo />

      <form
        action="/affilie/catalogue"
        role="search"
        className="order-last flex w-full items-center gap-2 lg:order-0 lg:max-w-xl lg:flex-1"
      >
        <label className="input w-full rounded-full border-0 bg-base-200 focus-within:outline-primary">
          <Search className="size-4.5 text-base-content/50" strokeWidth={1.75} aria-hidden="true" />
          <input type="search" name="q" placeholder={t.common.search} className="grow" />
        </label>
        <Link
          href="/affilie/catalogue"
          className="btn hidden rounded-full border-base-300 bg-base-100 font-medium sm:inline-flex"
        >
          {t.common.categories}
          <ChevronDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </form>

      <nav className="ml-auto flex items-center gap-2" aria-label="Compte">
        <Link href="/connexion" className="btn hidden rounded-full btn-ghost sm:inline-flex">
          <UserRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
          {t.common.signUp}
        </Link>
        <Link href="/connexion" className="btn rounded-full px-5 btn-primary">
          {t.common.signIn}
        </Link>
      </nav>
    </header>
  );
}
