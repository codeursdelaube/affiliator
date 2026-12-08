import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleCheck, HandCoins, Store, TrendingUp } from "lucide-react";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden rounded-box bg-linear-to-br from-mint via-[#f2fbf6] to-sand p-6 sm:p-8 lg:p-10">
      {/* Décor */}
      <div
        className="absolute -top-24 -right-16 -z-10 size-72 rounded-full bg-accent/15 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-28 left-1/3 -z-10 size-64 rounded-full bg-secondary/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="grid items-center gap-8 md:grid-cols-[1.15fr_1fr]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sand-strong px-3 py-1 text-xs font-bold tracking-wide text-[#7a5300] uppercase">
            <TrendingUp className="size-3.5" strokeWidth={2.25} aria-hidden="true" />
            {t.home.heroBadge}
          </span>

          <h1 className="mt-4 font-display text-5xl leading-[0.95] font-black tracking-tight text-neutral xl:text-6xl">
            {t.home.heroTitleTop}
            <br />
            <span className="text-primary">{t.home.heroTitleBottom}</span>
          </h1>

          <p className="mt-4 max-w-md text-base-content/70">{t.home.heroText}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/connexion?role=affilie"
              className="btn rounded-full px-6 shadow-lg shadow-primary/20 btn-primary"
            >
              {t.home.heroCtaAffiliate}
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link href="/connexion?role=boutique" className="btn rounded-full btn-ghost">
              <Store className="size-5" strokeWidth={1.75} aria-hidden="true" />
              {t.home.heroCtaShop}
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xs md:max-w-sm">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] bg-sand-strong ring-8 ring-white/70">
            <Image
              src="/images/hero/affiliee.webp"
              alt="Une jeune affiliée sourit en regardant son téléphone"
              fill
              priority
              sizes="(min-width: 768px) 384px, 90vw"
              className="object-cover"
            />
          </div>

          {/* Bulles façon WhatsApp */}
          <div className="absolute top-5 left-3 flex items-center gap-2 rounded-2xl rounded-tl-sm bg-white px-3 py-2 shadow-xl">
            <span className="grid size-8 place-items-center rounded-full bg-accent/20 text-primary">
              <CircleCheck className="size-4.5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="text-xs leading-tight">
              <span className="block font-semibold">{t.home.heroBubbleSale}</span>
              <span className="text-base-content/60">Casque · CMD-7K2F9Q</span>
            </span>
          </div>

          <div className="absolute right-3 bottom-6 flex items-center gap-2 rounded-2xl rounded-br-sm bg-[#dcf8c6] px-3 py-2 shadow-xl">
            <span className="grid size-8 place-items-center rounded-full bg-secondary text-secondary-content">
              <HandCoins className="size-4.5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="text-xs leading-tight">
              <span className="block text-base-content/70">{t.home.heroBubbleCommission}</span>
              <span className="text-sm font-extrabold text-primary">+{formatFcfa(2500)}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
