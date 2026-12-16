import Image from "next/image";
import { ArrowRight, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";

export function Hero() {
  return (
    <section className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-4 pt-8 pb-16 sm:px-6 sm:pt-12 sm:pb-20">
      <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-6">
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-wa-soft px-3.5 py-2 text-sm font-semibold text-green-dark">
          <span className="size-2 rounded-full bg-wa" aria-hidden="true" />
          {t.home.heroBadge}
        </span>
        <h1 className="m-0 text-[clamp(40px,6vw,64px)] leading-[1.02] font-extrabold tracking-[-1.5px]">
          {t.home.heroTitleTop}
          <br />
          <span className="text-green-dark">{t.home.heroTitleBottom}</span>
        </h1>
        <p className="m-0 max-w-[540px] text-[17px] leading-[1.55] text-text-2 sm:text-[19px]">
          {t.home.heroText}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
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
        <ul className="m-0 mt-1 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm text-text-2">
          {t.home.heroChecks.map((label) => (
            <li key={label} className="flex items-center gap-1.5">
              <Check size={16} strokeWidth={2.4} className="text-wa-check" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-[1_1_380px] justify-center">
        <div className="w-full max-w-[420px] overflow-hidden rounded-3xl border border-line bg-surface">
          <Image
            src="/images/hero-affiliate.jpg"
            alt="Affiliée recevant des commissions sur son téléphone"
            width={1024}
            height={1024}
            sizes="(max-width: 768px) 100vw, 420px"
            priority
            className="h-auto w-full object-cover"
          />
        </div>
      </div>
    </section>
  );
}
