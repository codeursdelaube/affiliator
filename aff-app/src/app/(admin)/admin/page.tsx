import type { Metadata } from "next";
import Link from "next/link";
import { ActivityChart } from "@/components/admin/ActivityChart";
import { FilterPills } from "@/components/ui/FilterPills";
import { StatCard } from "@/components/ui/StatCard";
import { ACTIVITY_PERIODS, parseActivityPeriod, ratePercent } from "@/lib/activity-stats";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { maskPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getActivity } from "@/server/admin/activity";
import { getAuditLog, getFraudSignals, getOverview, type FraudSignal } from "@/server/admin/queries";

export const metadata: Metadata = { title: "Administration" };

const o = t.admin.overview;
const ac = t.admin.activity;

/** Vue d'ensemble : chiffres clés, activité (graphiques), à traiter, signaux anti-fraude, dernières actions. */
export default async function AdminHomePage({ searchParams }: PageProps<"/admin">) {
  await requireRole("ADMIN");
  const days = parseActivityPeriod((await searchParams).periode);
  const [stats, signals, audit, activity] = await Promise.all([
    getOverview(),
    getFraudSignals(),
    getAuditLog(6),
    getActivity(days),
  ]);
  const conversion = ratePercent(activity.orders.total, activity.clicks.total);
  const validationRate = ratePercent(activity.validated.total, activity.orders.total);
  const perSale = activity.validated.total ? Math.round(activity.revenue.total / activity.validated.total) : null;
  const pct = (v: number | null) => (v === null ? ac.none : `${v.toLocaleString("fr-FR")} %`);
  const todo = [
    stats.openDisputes ? { href: "/admin/litiges", label: o.todoDisputes(stats.openDisputes) } : null,
    stats.openReports ? { href: "/admin/moderation", label: o.todoReports(stats.openReports) } : null,
    stats.toVerify ? { href: "/admin/boutiques?filtre=a-verifier", label: o.todoShops(stats.toVerify) } : null,
  ].filter((x) => x !== null);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{o.title}</h1>

      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(190px,1fr))]">
        <StatCard label={o.users} value={stats.profiles} caption={o.affiliates(stats.affiliates)} />
        <StatCard
          label={o.shops}
          value={stats.shops}
          caption={stats.toVerify ? o.toVerify(stats.toVerify) : undefined}
          captionTone="gold"
        />
        <StatCard label={o.products} value={stats.products} />
        <StatCard
          label={o.orders}
          value={stats.orders.total}
          caption={o.ordersCaption(stats.orders.byStatus.VALIDATED ?? 0, stats.orders.byStatus.CANCELLED ?? 0)}
        />
        <StatCard
          label={o.commissions}
          value={formatFcfa(stats.validated.affiliate)}
          caption={o.commissionsCaption(formatFcfa(stats.validated.platform))}
        />
      </div>

      <section aria-labelledby="activity-title" className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="activity-title" className="m-0 text-[19px] font-extrabold">
              {ac.title}
            </h2>
            <p className="m-0 text-sm text-text-2">{ac.intro(days)}</p>
          </div>
          <FilterPills
            label={ac.periodLabel}
            items={ACTIVITY_PERIODS.map((p) => ({
              href: p === 30 ? "/admin" : `/admin?periode=${p}`,
              label: ac.periods[p],
              active: p === days,
            }))}
          />
        </div>

        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(190px,1fr))]">
          <StatCard
            label={ac.conversion}
            value={pct(conversion)}
            caption={ac.conversionCaption(activity.orders.total, activity.clicks.total)}
          />
          <StatCard label={ac.validationRate} value={pct(validationRate)} caption={ac.validationCaption} />
          <StatCard
            label={ac.perSale}
            value={perSale === null ? ac.none : formatFcfa(perSale)}
            caption={ac.perSaleCaption}
          />
        </div>

        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
          <ActivityChart
            title={ac.clicks}
            {...activity.clicks}
            days={days}
            unit={ac.clicksUnit}
            caption={ac.clicksCaption}
          />
          <ActivityChart
            title={ac.signups}
            {...activity.signups}
            days={days}
            unit={ac.signupsUnit}
            caption={ac.signupsCaption(activity.signups.shops, activity.signups.affiliates)}
          />
          <ActivityChart title={ac.orders} {...activity.orders} days={days} unit={ac.ordersUnit} />
          <ActivityChart
            title={ac.validated}
            {...activity.validated}
            days={days}
            unit={ac.validatedUnit}
            caption={ac.validatedCaption}
          />
          <ActivityChart
            title={ac.revenue}
            {...activity.revenue}
            days={days}
            format={formatFcfa}
            unit={(n) => ac.revenueUnit(formatFcfa(n))}
          />
        </div>
        <p className="m-0 text-xs text-muted">{ac.trafficNote}</p>
      </section>

      <section aria-labelledby="todo-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
        <h2 id="todo-title" className="m-0 text-[19px] font-extrabold">
          {o.todo}
        </h2>
        {todo.length ? (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {todo.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex h-10 items-center rounded-full bg-gold-soft px-4 text-sm font-semibold text-[#4a3700] no-underline hover:bg-gold-tint"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-text-2">{o.todoNone}</p>
        )}
      </section>

      <section aria-labelledby="fraud-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
        <div className="flex flex-col gap-1">
          <h2 id="fraud-title" className="m-0 text-[19px] font-extrabold">
            {o.fraudTitle}
          </h2>
          <p className="m-0 text-sm text-text-2">{o.fraudIntro}</p>
        </div>
        {signals.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {signals.map((s, i) => (
              <li key={i} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3.5 text-sm">
                <span className="min-w-0 flex-1">{signalText(s)}</span>
                <Link href={signalHref(s)} className="text-sm font-semibold">
                  {o.see}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-text-2">{o.fraudNone}</p>
        )}
      </section>

      <section aria-labelledby="audit-title" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="audit-title" className="m-0 text-[19px] font-extrabold">
            {o.auditTitle}
          </h2>
          <Link href="/admin/journal" className="text-sm font-semibold">
            {o.auditAll}
          </Link>
        </div>
        {audit.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {audit.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-3 gap-y-1 rounded-2xl border border-line bg-surface p-3.5 text-sm">
                <strong>{a.actorName}</strong>
                <span className="font-mono text-[13px]">{a.action}</span>
                <span className="text-text-2">{a.target}</span>
                <span className="ml-auto text-xs text-muted">{formatDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-text-2">{t.admin.audit.none}</p>
        )}
      </section>
    </div>
  );
}

function signalText(s: FraudSignal): string {
  switch (s.kind) {
    case "clicks":
      return o.fraudClicks(s.name, s.clicks);
    case "phone":
      return o.fraudPhone(maskPhone(s.phone), s.orders, s.shops);
    case "self":
      return o.fraudSelf(s.name, s.orders);
    case "cancel":
      return o.fraudCancel(s.name, s.cancelled, s.confirmed);
  }
}

function signalHref(s: FraudSignal): string {
  switch (s.kind) {
    case "clicks":
    case "self":
      return `/admin/utilisateurs?q=${encodeURIComponent(s.name)}`;
    case "phone":
      return `/admin/utilisateurs?q=${encodeURIComponent(s.phone)}`;
    case "cancel":
      return `/admin/boutiques?q=${encodeURIComponent(s.name)}`;
  }
}
