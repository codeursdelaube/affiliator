import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, ShoppingBag } from "lucide-react";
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

/** Tableau de bord affilié (canevas AffiliateHome). */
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">
          {t.areas.hello}, {firstName}
        </h1>
        {profile.promoCode ? (
          <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-gold-ink">
            {d.promo(profile.promoCode)}
          </span>
        ) : null}
      </div>

      <section
        aria-label={d.available}
        className="flex flex-col gap-4 rounded-[22px] bg-green-dark p-5 text-white sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <span className="text-sm text-green-pale">{d.available}</span>
          <strong className="font-display text-[40px] leading-none text-gold-light">
            {formatFcfa(money.available)}
          </strong>
          {money.inPayout > 0 ? (
            <span className="text-[13px] text-green-pale">{d.inPayout(formatFcfa(money.inPayout))}</span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-sm">
          <div className="flex flex-col">
            <span className="text-green-pale">{d.pending}</span>
            <strong className="text-lg">{formatFcfa(money.pending)}</strong>
            <span className="text-xs text-green-pale">{d.pendingHelp}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-green-pale">{d.withdrawn}</span>
            <strong className="text-lg">{formatFcfa(money.withdrawn)}</strong>
          </div>
        </div>
        <ButtonLink
          href="/affilie/portefeuille"
          variant="money"
          size="lg"
          className="w-full sm:w-auto sm:self-start"
        >
          {d.withdraw}
        </ButtonLink>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <StatCard label={d.statClicks} value={counters.clicks} />
        <StatCard label={d.statOrders} value={counters.orders} />
        <StatCard label={d.statValidated} value={counters.validated} />
      </div>

      <section aria-labelledby="share-title" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="share-title" className="m-0 text-[19px] font-extrabold">
            {d.shareToday}
          </h2>
          <Link href="/affilie/catalogue" className="text-sm font-semibold">
            {d.seeCatalog}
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
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {suggestions.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5"
              >
                <ProductThumb url={item.images[0]?.url} alt="" sizes="64px" className="w-16 flex-none" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-[15px] font-semibold">{item.title}</span>
                  <span className="text-xs text-muted">
                    {formatFcfa(item.price)} · {item.shop.name}
                  </span>
                  <EarnBadge amount={item.earn} size="sm" />
                </div>
                <ButtonLink
                  href={`/affilie/catalogue/${item.id}`}
                  variant="whatsapp"
                  aria-label={`${d.share} ${item.title}`}
                  className="size-12 flex-none px-0"
                >
                  <MessageCircle size={22} strokeWidth={2.2} aria-hidden="true" />
                </ButtonLink>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="traffic-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="traffic-title" className="m-0 text-[19px] font-extrabold">
            {d.trafficTitle}
          </h2>
          <div className="flex gap-4 text-sm font-semibold">
            <Link href="/affilie/liens">{d.myLinks}</Link>
            <Link href="/affilie/commissions">{d.myCommissions}</Link>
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
