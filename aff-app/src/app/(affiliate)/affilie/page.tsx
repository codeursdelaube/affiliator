import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  MessageCircle,
  MousePointerClick,
  ShoppingBag,
  Tag,
  Wallet,
} from "lucide-react";
import { DailyBarChart } from "@/components/charts/DailyBarChart";
import { ButtonLink } from "@/components/ui/Button";
import { EarnBadge } from "@/components/ui/EarnBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { StatCard } from "@/components/ui/StatCard";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { countryOfPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getAffiliateCounters, getAffiliateMoney, getShareSuggestions } from "@/server/affiliate/queries";
import { getDailyTraffic } from "@/server/traffic";

export const metadata: Metadata = { title: "Accueil affilié" };

const d = t.affiliate.dashboard;

/** Tableau de bord affilié — interface e-commerce moderne orientée partage WhatsApp. */
export default async function AffiliateHomePage() {
  const profile = await requireRole("AFFILIATE");
  const country = countryOfPhone(profile.phone);
  const [money, counters, suggestions, traffic] = await Promise.all([
    getAffiliateMoney(profile.id),
    getAffiliateCounters(profile.id),
    getShareSuggestions(profile.id, 4, country.dial),
    getDailyTraffic({ affiliateId: profile.id }, 14),
  ]);
  const firstName = profile.fullName.split(" ")[0];

  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
            {t.areas.hello}, {firstName}
          </h1>
          <p className="m-0 text-sm text-muted">
            {country.name} · {d.seeCatalog} et partage tes liens en un clic.
          </p>
        </div>
        {profile.promoCode ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-border bg-gold-tint px-3.5 py-1.5 text-xs font-bold text-gold-ink">
            <Tag size={14} strokeWidth={2.2} aria-hidden="true" />
            {d.promo(profile.promoCode)}
          </span>
        ) : null}
      </div>

      <section
        aria-label={d.available}
        className="grid grid-cols-1 gap-5 rounded-[24px] bg-green-dark p-5 text-white sm:p-7 lg:grid-cols-[1.2fr_1fr] lg:items-center"
      >
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold tracking-wider text-green-pale uppercase">
            {d.available}
          </span>
          <strong className="font-display text-[38px] leading-none font-extrabold tracking-tight text-gold-light tabular-nums sm:text-[46px]">
            {formatFcfa(money.available)}
          </strong>
          {money.inPayout > 0 ? (
            <span className="text-[13px] text-green-pale">{d.inPayout(formatFcfa(money.inPayout))}</span>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2.5">
            <ButtonLink href="/affilie/portefeuille" variant="money" size="lg" className="flex-1 sm:flex-none">
              <Wallet size={18} strokeWidth={2.2} aria-hidden="true" />
              {d.withdraw}
            </ButtonLink>
            <Link
              href="/affilie/catalogue"
              className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-[14px] border border-white/25 bg-white/10 px-5 text-[15px] font-semibold text-white no-underline transition-colors hover:bg-white/15 sm:flex-none"
            >
              {d.seeCatalog}
              <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <div className="flex flex-col gap-1 rounded-2xl bg-white/10 p-4">
            <span className="text-xs font-medium text-green-pale">{d.pending}</span>
            <strong className="font-display text-xl leading-tight font-extrabold tabular-nums sm:text-2xl">
              {formatFcfa(money.pending)}
            </strong>
            <span className="text-[11px] leading-snug text-green-pale/90">{d.pendingHelp}</span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl bg-white/10 p-4">
            <span className="text-xs font-medium text-green-pale">{d.withdrawn}</span>
            <strong className="font-display text-xl leading-tight font-extrabold tabular-nums sm:text-2xl">
              {formatFcfa(money.withdrawn)}
            </strong>
            <span className="text-[11px] leading-snug text-green-pale/90">Mobile Money</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label={d.statClicks}
          value={counters.clicks}
          icon={<MousePointerClick size={18} strokeWidth={2.1} aria-hidden="true" />}
        />
        <StatCard
          label={d.statOrders}
          value={counters.orders}
          icon={<ShoppingBag size={18} strokeWidth={2.1} aria-hidden="true" />}
        />
        <StatCard
          label={d.statValidated}
          value={counters.validated}
          captionTone="green"
          icon={<BadgeCheck size={18} strokeWidth={2.1} aria-hidden="true" />}
        />
      </div>

      <section aria-labelledby="share-title" className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="share-title" className="m-0 text-[20px] font-extrabold tracking-tight">
            {d.shareToday}
          </h2>
          <Link
            href="/affilie/catalogue"
            className="inline-flex items-center gap-1 text-sm font-semibold no-underline hover:underline"
          >
            {d.seeCatalog}
            <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        </div>

        {suggestions.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={d.noShareTitle}
            text={d.noShareText}
            action={<ButtonLink href="/affilie/catalogue">{d.seeCatalog}</ButtonLink>}
          />
        ) : (
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:gap-4 lg:grid-cols-4">
            {suggestions.map((item, i) => (
              <li key={item.id}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[20px] border border-line bg-surface transition-colors hover:border-line-strong">
                  <Link href={`/affilie/catalogue/${item.id}`} className="block p-2 pb-0" tabIndex={-1} aria-hidden="true">
                    <ProductThumb
                      url={item.images[0]?.url}
                      alt=""
                      sizes="(min-width: 1024px) 22vw, 46vw"
                      priority={i < 2}
                      zoom
                      overlay={
                        <div className="absolute right-2 bottom-2 left-2 flex justify-start">
                          <EarnBadge amount={item.earn} size="sm" />
                        </div>
                      }
                    />
                  </Link>
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <Link
                      href={`/affilie/catalogue/${item.id}`}
                      className="line-clamp-2 text-[14px] leading-snug font-semibold text-text no-underline hover:text-green-dark sm:text-[15px]"
                    >
                      {item.title}
                    </Link>
                    <strong className="font-display text-[17px] leading-tight font-extrabold text-green-dark tabular-nums">
                      {formatFcfa(item.price)}
                    </strong>
                    <span className="flex items-center gap-1 truncate text-xs text-muted">
                      <span className="truncate font-medium text-text-2">{item.shop.name}</span>
                      {item.shop.verified ? (
                        <BadgeCheck size={13} strokeWidth={2.2} className="flex-none text-green-dark" aria-hidden="true" />
                      ) : null}
                    </span>
                    <div className="mt-auto pt-2">
                      <ButtonLink
                        href={`/affilie/catalogue/${item.id}`}
                        variant="whatsapp"
                        size="sm"
                        className="w-full"
                      >
                        <MessageCircle size={15} strokeWidth={2.3} aria-hidden="true" />
                        {d.share}
                      </ButtonLink>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="traffic-title" className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="traffic-title" className="m-0 text-[20px] font-extrabold tracking-tight">
            {d.trafficTitle}
          </h2>
          <div className="flex gap-4 text-sm font-semibold">
            <Link href="/affilie/liens" className="no-underline hover:underline">
              {d.myLinks}
            </Link>
            <Link href="/affilie/commissions" className="no-underline hover:underline">
              {d.myCommissions}
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DailyBarChart title={d.chartClicks} unit={t.shop.clicksUnit} data={traffic.clicks} />
          <DailyBarChart title={d.chartOrders} unit={t.shop.ordersUnit} data={traffic.orders} />
        </div>
      </section>
    </div>
  );
}
