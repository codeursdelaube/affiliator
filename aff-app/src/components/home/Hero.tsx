import Image from "next/image";
import { ArrowRight, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";

export function Hero() {
  return (
    <section className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pb-20">
      <div className="flex min-w-0 flex-col items-start gap-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-wa-line bg-wa-soft px-3.5 py-2 text-sm font-semibold text-green-dark">
          <span className="size-2 rounded-full bg-wa" aria-hidden="true" />
          {t.home.heroBadge}
        </span>
        <h1 className="m-0 max-w-[680px] text-[clamp(40px,6vw,68px)] leading-[1.02] font-extrabold tracking-[-1.5px]">
          {t.home.heroTitleTop}
          <br />
          <span className="text-green-dark">{t.home.heroTitleBottom}</span>
        </h1>
        <p className="m-0 max-w-[560px] text-[17px] leading-[1.6] text-text-2 sm:text-[19px]">
          {t.home.heroText}
        </p>
        <div className="mt-1 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/connexion?role=affilie" variant="money" size="lg" className="w-full sm:w-auto">
            {t.home.heroCtaAffiliate}
            <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
          </ButtonLink>
          <ButtonLink
            href="/connexion?role=boutique"
            variant="primary"
            size="lg"
            className="w-full sm:w-auto"
          >
            {t.home.heroCtaShop}
          </ButtonLink>
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm text-text-2">
          {t.home.heroChecks.map((label) => (
            <li key={label} className="flex items-center gap-1.5">
              <Check size={16} strokeWidth={2.4} className="text-wa-check" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative flex min-w-0 justify-center py-2 sm:py-5">
        <div
          className="absolute top-1/2 left-1/2 size-[min(78vw,390px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-wa-soft"
          aria-hidden="true"
        />
        <div className="relative w-full max-w-[420px] rounded-[30px] border border-line bg-surface p-2">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[23px] bg-wa-soft">
            <Image
              src="/images/hero-affiliate.jpg"
              alt="Une affiliée sourit en regardant son téléphone, avec des billets FCFA à la main"
              fill
              priority
              sizes="(max-width: 1024px) 90vw, 420px"
              className="object-cover object-center"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
