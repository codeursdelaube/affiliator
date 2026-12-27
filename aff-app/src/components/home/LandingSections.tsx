import Image from "next/image";
import Link from "next/link";
import { Check, type LucideIcon, MessageCircle, ShieldCheck, ShoppingBag, Users, Wallet } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { APP_NAME } from "@/config/settings";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";

function Kicker({ children, tone = "gold" }: { children: string; tone?: "gold" | "light" }) {
  return (
    <span
      className={`text-sm font-bold tracking-[1px] uppercase ${tone === "gold" ? "text-gold-text" : "text-gold-light"}`}
    >
      {children}
    </span>
  );
}

function SectionTitle({ id, children }: { id?: string; children: string }) {
  return (
    <h2 id={id} className="m-0 text-[clamp(30px,4vw,42px)] leading-[1.1] font-extrabold">
      {children}
    </h2>
  );
}

/* ───────────── Comment ça marche ───────────── */

export function HowItWorks() {
  return (
    <section id="comment" aria-labelledby="comment-title" className="border-y border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex max-w-[640px] flex-col gap-3">
          <Kicker>{t.home.howKicker}</Kicker>
          <SectionTitle id="comment-title">{t.home.howTitle}</SectionTitle>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <StepsCard
            title={t.home.howShopTitle}
            steps={t.home.howShop}
            icon={ShoppingBag}
            className="border-wa-line bg-wa-tint"
            iconBox="bg-green-dark text-white"
            dot="border-green-dark text-green-dark"
          />
          <StepsCard
            title={t.home.howAffiliateTitle}
            steps={t.home.howAffiliate}
            icon={MessageCircle}
            className="border-gold-line bg-gold-tint"
            iconBox="bg-gold text-gold-deep"
            dot="border-gold-text text-gold-ink"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {SHOWCASE_PHOTOS.map((photo) => (
            <figure
              key={photo.src}
              className="group m-0 flex flex-col overflow-hidden rounded-[20px] border border-line bg-bg"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-photo">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="(min-width: 640px) 32vw, 100vw"
                  className="object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
                <span
                  className={`absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-bold ${photo.badgeClass}`}
                >
                  {photo.badge}
                </span>
              </div>
              <figcaption className="flex flex-col gap-0.5 p-4">
                <strong className="text-[15px] font-extrabold text-text">{photo.title}</strong>
                <span className="text-[13px] leading-snug text-text-2">{photo.text}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

const SHOWCASE_PHOTOS = [
  {
    src: "/boutique.png",
    alt: "Vendeur dans une boutique de téléphones et d'ordinateurs avec un client",
    badge: "Boutique",
    badgeClass: "bg-green-dark text-white",
    title: "Commerces locaux & tech",
    text: "Publie tes produits, fixe ta commission et ne paie que sur les ventes confirmées.",
  },
  {
    src: "/boutique2.png",
    alt: "Boutique moderne de sneakers et streetwear en Afrique",
    badge: "Boutique",
    badgeClass: "bg-green-dark text-white",
    title: "Mode, sneakers & tendances",
    text: "Multiplie tes commandes grâce à des jeunes qui recommandent tes articles chaque jour.",
  },
  {
    src: "/affilie.png",
    alt: "Jeune affilié utilisant WhatsApp sur son téléphone",
    badge: "Affilié",
    badgeClass: "bg-gold text-gold-deep",
    title: "Partage direct sur WhatsApp",
    text: "Sans stock ni capital : choisis un produit, partage ton lien et encaisse sur Mobile Money.",
  },
] as const;

function StepsCard(props: {
  title: string;
  steps: ReadonlyArray<{ title: string; text: string }>;
  icon: LucideIcon;
  className: string;
  iconBox: string;
  dot: string;
}) {
  const Icon = props.icon;
  return (
    <div className={`flex flex-col gap-5 rounded-[20px] border p-6 sm:p-8 ${props.className}`}>
      <h3 className="m-0 flex items-center gap-2.5 text-2xl font-extrabold">
        <span
          className={`flex size-10 items-center justify-center rounded-xl ${props.iconBox}`}
          aria-hidden="true"
        >
          <Icon size={20} strokeWidth={2} />
        </span>
        {props.title}
      </h3>
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {props.steps.map((step, i) => (
          <li key={step.title} className="flex gap-3.5">
            <span
              className={`flex size-8 flex-none items-center justify-center rounded-full border-[1.5px] bg-surface font-bold ${props.dot}`}
            >
              {i + 1}
            </span>
            <div>
              <strong className="block text-[17px]">{step.title}</strong>
              <span className="text-[15px] leading-normal text-text-2">{step.text}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ───────────── Confiance ───────────── */

const TRUST_ICONS: LucideIcon[] = [Check, ShieldCheck, Wallet, Users];

export function Trust() {
  return (
    <section
      id="confiance"
      aria-labelledby="confiance-title"
      className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-16 sm:px-6 sm:py-20"
    >
      <div className="flex max-w-[680px] flex-col gap-3">
        <Kicker>{t.home.trustKicker}</Kicker>
        <SectionTitle id="confiance-title">{t.home.trustTitle}</SectionTitle>
      </div>
      <ul className="m-0 grid grid-cols-1 list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {t.home.trust.map((item, i) => {
          const Icon = TRUST_ICONS[i];
          return (
            <li key={item.title}>
              <Reveal
                index={i}
                className="flex h-full flex-col gap-3 rounded-[18px] border border-line bg-surface p-6"
              >
                <Icon size={28} strokeWidth={2} className="text-green-dark" aria-hidden="true" />
                <h3 className="m-0 text-[19px] font-extrabold">{item.title}</h3>
                <p className="m-0 text-[15px] leading-[1.55] text-text-2">{item.text}</p>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────── Combien je gagne ? ───────────── */

export function EarningsExample() {
  const earn = Math.floor((t.home.examplePrice * t.home.exampleRate) / 100);
  return (
    <section id="exemple" aria-labelledby="exemple-title" className="bg-green-dark text-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-4 py-16 sm:px-6 sm:py-[72px]">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-4">
          <Kicker tone="light">{t.home.exampleKicker}</Kicker>
          <SectionTitle id="exemple-title">{t.home.exampleTitle}</SectionTitle>
          <p className="m-0 text-[17px] leading-[1.6] text-green-pale">{t.home.exampleText}</p>
        </div>
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3.5 rounded-[20px] bg-surface p-6 text-text sm:p-7">
          <div className="flex justify-between gap-3 text-base">
            <span className="text-text-2">{t.home.examplePriceLabel}</span>
            <strong>{formatFcfa(t.home.examplePrice)}</strong>
          </div>
          <div className="flex justify-between gap-3 text-base">
            <span className="text-text-2">{t.home.exampleRateLabel}</span>
            <strong>{t.home.exampleRate} %</strong>
          </div>
          <div className="h-px bg-line" />
          <div className="flex items-center justify-between gap-3 rounded-[14px] bg-gold-soft px-4 py-3.5">
            <span className="font-semibold text-gold-ink">{t.home.exampleEarnLabel}</span>
            <strong className="font-display text-[26px] text-gold-deep">{formatFcfa(earn)}</strong>
          </div>
          <p className="m-0 text-[13px] leading-normal text-muted">{t.home.exampleNote}</p>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Charte ───────────── */

export function Charter() {
  return (
    <section
      id="charte"
      aria-labelledby="charte-title"
      className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-10 px-4 py-16 sm:px-6 sm:py-20"
    >
      <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3">
        <Kicker>{t.home.charterKicker}</Kicker>
        <SectionTitle id="charte-title">{t.home.charterTitle}</SectionTitle>
        <Link href="/charte" className="text-base font-semibold text-green-dark hover:text-green-darker">
          {t.home.charterLink}
        </Link>
      </div>
      <ul className="m-0 grid grid-cols-1 min-w-0 flex-[1_1_520px] list-none gap-3.5 p-0 sm:grid-cols-2">
        {t.home.charter.map((item) => (
          <li
            key={item.strong}
            className="rounded-[14px] border border-line bg-surface px-[18px] py-4 text-[15px] leading-normal"
          >
            <strong>{item.strong}</strong>
            {item.rest}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────── Appel à l'action ───────────── */

export function CtaBand() {
  return (
    <section className="mx-auto mb-16 max-w-[1200px] px-4 sm:mb-20 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-7 rounded-[28px] bg-wa px-6 py-12 sm:px-10 sm:py-14">
        <div className="flex max-w-[620px] flex-col gap-2.5">
          <h2 className="m-0 text-[clamp(28px,4vw,40px)] leading-[1.1] font-extrabold text-green-ink">
            {t.home.ctaTitle}
          </h2>
          <p className="m-0 text-lg text-green-ink">{t.home.ctaText}</p>
        </div>
        <Link
          href="/connexion"
          className="inline-flex min-h-14 w-full items-center justify-center rounded-[14px] bg-green-ink px-6 text-[17px] font-bold text-white no-underline hover:bg-green-darker sm:w-auto"
        >
          {t.home.ctaButton}
        </Link>
      </div>
    </section>
  );
}

/* ───────────── Pied de page ───────────── */

export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6">
        <span>© 2026 {APP_NAME}</span>
        <nav aria-label="Liens légaux" className="flex flex-wrap gap-5">
          {t.home.footerLinks.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted hover:text-green-dark">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
