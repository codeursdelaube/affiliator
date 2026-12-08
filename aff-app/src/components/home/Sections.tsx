import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgePercent, Ban, MessageCircle, ShieldCheck, Wallet } from "lucide-react";
import { CategoryIcon } from "@/components/home/CategoryIcon";
import { Reveal } from "@/components/ui/Reveal";
import { PRODUCT_CATEGORIES } from "@/config/settings";
import { DEMO_PRODUCTS, DEMO_SHOPS, demoCommissionFor } from "@/content/demo";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";

/* ───────────── Catégories : barre latérale (bureau) et puces (mobile) ───────────── */

export function CategorySidebar() {
  return (
    <aside className="hidden w-56 shrink-0 rounded-box border border-base-300 p-4 lg:block">
      <h2 className="px-2 text-lg font-bold">{t.common.categories}</h2>
      <span className="mx-2 mt-1 mb-3 block h-0.5 w-8 rounded-full bg-secondary" aria-hidden="true" />
      <ul className="space-y-0.5">
        {PRODUCT_CATEGORIES.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/affilie/catalogue?categorie=${c.slug}`}
              className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm text-base-content/80 transition-colors hover:bg-mint hover:text-primary"
            >
              <CategoryIcon slug={c.slug} />
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function CategoryChips() {
  return (
    <nav aria-label={t.common.categories} className="-mx-4 overflow-x-auto px-4 lg:hidden">
      <ul className="flex w-max gap-2">
        {PRODUCT_CATEGORIES.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/affilie/catalogue?categorie=${c.slug}`}
              className="flex items-center gap-2 rounded-full border border-base-300 bg-base-100 px-3.5 py-2 text-sm whitespace-nowrap"
            >
              <CategoryIcon slug={c.slug} className="size-4 text-primary" />
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ───────────── Cartes promo à droite du hero ───────────── */

export function PromoCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1">
      <PromoCard
        tone="sand"
        kicker={t.home.promoShopKicker}
        title={t.home.promoShopTitle}
        text={t.home.promoShopText}
        cta={t.home.promoShopCta}
        href="/connexion?role=boutique"
        image="/images/hero/boutique.webp"
        alt="Un commerçant souriant"
      />
      <PromoCard
        tone="mint"
        kicker={t.home.promoAffiliateKicker}
        title={t.home.promoAffiliateTitle}
        text={t.home.promoAffiliateText}
        cta={t.home.promoAffiliateCta}
        href="/affilie/catalogue"
        image="/images/products/casque.webp"
        alt="Casque audio sur fond jaune"
      />
    </div>
  );
}

function PromoCard(props: {
  tone: "sand" | "mint";
  kicker: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string;
  alt: string;
}) {
  const toneClass = props.tone === "sand" ? "bg-sand" : "bg-mint";
  const kickerClass = props.tone === "sand" ? "bg-sand-strong text-[#7a5300]" : "bg-mint-strong text-primary";
  return (
    <article className={`relative flex min-h-44 overflow-hidden rounded-box ${toneClass} p-5`}>
      <div className="relative z-10 flex max-w-[60%] flex-col">
        <span className={`w-fit rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${kickerClass}`}>
          {props.kicker}
        </span>
        <h3 className="mt-2 text-lg leading-snug font-extrabold">{props.title}</h3>
        <p className="mt-1 text-sm text-base-content/65">{props.text}</p>
        <Link
          href={props.href}
          className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold underline-offset-4 hover:underline"
        >
          {props.cta}
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <div className="absolute top-1/2 -right-8 size-32 -translate-y-1/2 overflow-hidden rounded-full ring-6 ring-white/80">
        <Image src={props.image} alt={props.alt} fill sizes="128px" className="object-cover" />
      </div>
    </article>
  );
}

/* ───────────── Produits populaires ───────────── */

const CARD_TONES = ["bg-mint", "bg-sand", "bg-sky", "bg-blush"] as const;

export function PopularProducts() {
  const products = DEMO_PRODUCTS.slice(0, 8);
  return (
    <section aria-labelledby="popular-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="popular-title" className="text-xl font-bold">
            {t.home.popularTitle}
          </h2>
          <p className="text-sm text-base-content/60">{t.home.popularSubtitle}</p>
        </div>
        <Link
          href="/affilie/catalogue"
          className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[#8a5e00] hover:underline"
        >
          {t.common.seeAll}
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {products.map((p, i) => {
          const shop = DEMO_SHOPS.find((s) => s.slug === p.shopSlug);
          return (
            <li key={p.id}>
              <Reveal delay={(i % 4) * 0.05}>
                <article
                  className={`group relative flex h-full flex-col rounded-box ${CARD_TONES[i % CARD_TONES.length]} p-3 transition-transform hover:-translate-y-0.5`}
                >
                  {p.badge ? (
                    <span className="absolute top-5 left-5 z-10 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-primary shadow-sm">
                      {p.badge}
                    </span>
                  ) : null}
                  <div className="relative aspect-square overflow-hidden rounded-2xl bg-white">
                    <Image
                      src={p.image}
                      alt={p.title}
                      fill
                      sizes="(min-width: 768px) 220px, 45vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col px-1 pt-3 text-center">
                    <h3 className="line-clamp-2 text-sm leading-snug font-semibold">{p.title}</h3>
                    <p className="mt-0.5 text-xs text-base-content/55">{shop?.name}</p>
                    <p className="mt-1.5 font-bold">{formatFcfa(p.price)}</p>
                    <p className="mx-auto mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-primary">
                      <BadgePercent className="size-3.5" strokeWidth={2} aria-hidden="true" />
                      {formatFcfa(demoCommissionFor(p))}
                      <span className="hidden sm:inline">{t.common.perSale}</span>
                    </p>
                  </div>
                </article>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────── Bandeau des garanties ───────────── */

const FEATURE_STYLES = [
  { icon: Wallet, className: "bg-sand text-[#8a5e00]" },
  { icon: ShieldCheck, className: "bg-mint text-primary" },
  { icon: MessageCircle, className: "bg-sky text-info" },
  { icon: BadgePercent, className: "bg-blush text-[#b4532a]" },
] as const;

export function FeatureStrip() {
  return (
    <section
      aria-label="Nos garanties"
      className="grid gap-4 rounded-box border border-base-300 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4"
    >
      {t.home.features.map((f, i) => {
        const { icon: Icon, className } = FEATURE_STYLES[i];
        return (
          <div key={f.title} className="flex items-center gap-3">
            <span className={`grid size-11 shrink-0 place-items-center rounded-full ${className}`}>
              <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{f.title}</span>
              <span className="block text-xs text-base-content/60">{f.text}</span>
            </span>
          </div>
        );
      })}
    </section>
  );
}

/* ───────────── Comment ça marche ───────────── */

export function HowItWorks() {
  return (
    <section aria-labelledby="steps-title">
      <h2 id="steps-title" className="text-xl font-bold">
        {t.home.stepsTitle}
      </h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <StepList title={t.home.stepsAffiliateTitle} steps={t.home.stepsAffiliate} tone="mint" />
        <StepList title={t.home.stepsShopTitle} steps={t.home.stepsShop} tone="sand" />
      </div>
    </section>
  );
}

function StepList({
  title,
  steps,
  tone,
}: {
  title: string;
  steps: ReadonlyArray<{ title: string; text: string }>;
  tone: "mint" | "sand";
}) {
  const dot = tone === "mint" ? "bg-primary text-primary-content" : "bg-secondary text-secondary-content";
  return (
    <Reveal className="rounded-box border border-base-300 p-5">
      <h3 className="font-bold">{title}</h3>
      <ol className="mt-4 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${dot}`}>
              {i + 1}
            </span>
            <span>
              <span className="block font-semibold">{s.title}</span>
              <span className="block text-sm text-base-content/65">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}

/* ───────────── Charte ───────────── */

export function CharterBanner() {
  return (
    <section className="relative overflow-hidden rounded-box bg-whatsapp-dark p-6 text-white sm:p-8">
      <div
        className="absolute -right-10 -bottom-16 size-56 rounded-full bg-secondary/30 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-content">
          <Ban className="size-7" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="flex-1">
          <h2 className="text-xl font-bold">{t.home.charterTitle}</h2>
          <p className="mt-1 max-w-2xl text-sm text-white/80">{t.home.charterText}</p>
        </div>
        <Link
          href="/charte"
          className="btn rounded-full border-0 bg-white text-whatsapp-dark hover:bg-white/90"
        >
          {t.home.charterCta}
        </Link>
      </div>
    </section>
  );
}
