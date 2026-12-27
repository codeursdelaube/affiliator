import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  ExternalLink,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import { format, startOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { DailyBarChart } from "@/components/charts/DailyBarChart";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { StatCard } from "@/components/ui/StatCard";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { getShopTrust, requireShop } from "@/server/shop/queries";
import { getDailyTraffic } from "@/server/traffic";

export const metadata: Metadata = { title: "Tableau de bord boutique" };

const d = t.shop;
const grouped = (n: number) => formatFcfa(n).replace(/\s*FCFA$/, "");

/** Tableau de bord boutique — vue vendeur e-commerce moderne et responsive. */
export default async function ShopDashboardPage() {
  const { profile, shop } = await requireShop();
  const now = new Date();
  const monthStart = startOfMonth(now);

  const [accounts, trust, settings, statusCounts, validatedSales, paidThisMonth, lockedCount, members, toProcess, top, traffic] =
    await Promise.all([
      db.ledgerAccount.findMany({
        where: { profileId: profile.id, kind: { in: ["SHOP_AVAILABLE", "SHOP_LOCKED"] } },
      }),
      getShopTrust(shop.id),
      getSettings(),
      db.order.groupBy({ by: ["status"], where: { shopId: shop.id }, _count: { _all: true } }),
      db.$queryRaw<{ total: bigint | null }[]>`
        SELECT SUM("unitPrice" * "quantity") AS total FROM "Order"
        WHERE "shopId" = ${shop.id} AND status = 'VALIDATED'`,
      db.commission.aggregate({
        where: { order: { shopId: shop.id }, status: "AVAILABLE", maturesAt: { gte: monthStart } },
        _sum: { affiliateAmount: true },
      }),
      db.commission.count({
        where: { order: { shopId: shop.id }, status: { in: ["LOCKED", "MATURING", "FROZEN"] } },
      }),
      shop.program
        ? db.programMembership.groupBy({
            by: ["status"],
            where: { programId: shop.program.id, status: { in: ["ACCEPTED", "PENDING"] } },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      db.order.findMany({
        where: { shopId: shop.id, status: "NEW" },
        orderBy: { createdAt: "asc" },
        take: 5,
        include: {
          product: { select: { title: true } },
          commission: { select: { affiliateAmount: true } },
          link: { select: { affiliate: { select: { fullName: true } } } },
        },
      }),
      db.commission.groupBy({
        by: ["affiliateId"],
        where: { order: { shopId: shop.id }, status: "AVAILABLE" },
        _count: { _all: true },
        _sum: { affiliateAmount: true },
        orderBy: { _sum: { affiliateAmount: "desc" } },
        take: 3,
      }),
      getDailyTraffic({ shopId: shop.id }, 14),
    ]);

  const topProfiles = top.length
    ? await db.profile.findMany({
        where: { id: { in: top.map((x) => x.affiliateId) } },
        select: { id: true, fullName: true },
      })
    : [];
  const balance = (kind: string) => accounts.find((a) => a.kind === kind)?.balance ?? 0;
  const available = balance("SHOP_AVAILABLE");
  const locked = balance("SHOP_LOCKED");
  const count = (s: string) => statusCounts.find((r) => r.status === s)?._count._all ?? 0;
  const memberCount = (s: string) => members.find((r) => r.status === s)?._count._all ?? 0;
  const month = format(now, "MMMM yyyy", { locale: fr });

  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
            {d.dashboard}
          </h1>
          <span className="text-sm text-muted">
            {shop.name} · {month.charAt(0).toUpperCase() + month.slice(1)}
          </span>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <ButtonLink href={`/b/${shop.slug}`} variant="outline" size="md" className="flex-1 sm:flex-none">
            <ExternalLink size={16} strokeWidth={2.2} aria-hidden="true" />
            Vitrine
          </ButtonLink>
          <ButtonLink href="/boutique/produits/nouveau" size="md" className="flex-1 sm:flex-none">
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            {d.addProduct}
          </ButtonLink>
        </div>
      </div>

      {!shop.program ? (
        <Notice tone="money">
          {d.noProgram}{" "}
          <Link href="/boutique/programme" className="font-semibold">
            {d.createProgram}
          </Link>
        </Notice>
      ) : available <= 0 ? (
        <Notice tone="danger">{d.zeroBalance}</Notice>
      ) : available < settings.shopLowBalanceAlert ? (
        <Notice tone="money">{d.lowBalance}</Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="flex flex-col justify-between gap-5 rounded-[24px] bg-green-dark p-5 text-white sm:flex-row sm:items-center sm:p-7 lg:col-span-2">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wider text-green-pale uppercase">
              {d.wallet}
            </span>
            <strong className="font-display text-[38px] leading-none font-extrabold tracking-tight tabular-nums sm:text-[44px]">
              {formatFcfa(available + locked)}
            </strong>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-green-pale">
              <span className="tabular-nums">Disponible : {formatFcfa(available)}</span>
              {locked > 0 ? <span className="tabular-nums">{d.lockedOn(grouped(locked), lockedCount)}</span> : null}
            </div>
          </div>
          <ButtonLink
            href="/boutique/portefeuille"
            variant="whatsapp"
            size="lg"
            className="w-full sm:w-auto sm:flex-none"
          >
            <Wallet size={18} strokeWidth={2.2} aria-hidden="true" />
            {d.topup}
          </ButtonLink>
        </div>

        <div className="flex flex-col justify-center gap-1.5 rounded-[24px] border-[1.5px] border-gold-border bg-gold-tint p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-gold-ink">{d.trustTitle}</span>
            <BadgeCheck size={20} strokeWidth={2.2} className="text-gold-text" aria-hidden="true" />
          </div>
          {trust.validatedRate !== null ? (
            <>
              <strong className="font-display text-[34px] leading-tight font-extrabold text-gold-deep tabular-nums">
                {trust.validatedRate} %
              </strong>
              <span className="text-[13px] text-[#4a3700]">{d.trustSub}</span>
            </>
          ) : (
            <>
              <strong className="font-display text-[24px] leading-tight font-extrabold text-gold-deep">
                {d.trustNew}
              </strong>
              <span className="text-[13px] text-[#4a3700]">{d.trustNewSub}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label={d.statValidated}
          value={count("VALIDATED")}
          caption={d.statSalesOf(formatFcfa(Number(validatedSales[0]?.total ?? 0)))}
          captionTone="green"
          icon={<BadgeCheck size={18} strokeWidth={2.1} aria-hidden="true" />}
        />
        <StatCard
          label={d.statToProcess}
          value={count("NEW")}
          caption={d.statToProcessSub}
          captionTone="gold"
          icon={<Clock size={18} strokeWidth={2.1} aria-hidden="true" />}
        />
        <StatCard
          label={d.statPaid}
          value={grouped(paidThisMonth._sum.affiliateAmount ?? 0)}
          caption={d.statPaidSub}
          icon={<Wallet size={18} strokeWidth={2.1} aria-hidden="true" />}
        />
        <StatCard
          label={d.statAffiliates}
          value={memberCount("ACCEPTED")}
          icon={<Users size={18} strokeWidth={2.1} aria-hidden="true" />}
          caption={
            memberCount("PENDING") > 0 ? (
              <Link href="/boutique/affilies?onglet=demandes" className="text-gold-text no-underline hover:underline">
                {d.statPending(memberCount("PENDING"))}
              </Link>
            ) : (
              d.statPending(0)
            )
          }
        />
      </div>

      <section aria-labelledby="traffic-title" className="flex flex-col gap-3.5">
        <h2 id="traffic-title" className="m-0 text-[20px] font-extrabold tracking-tight">
          {d.trafficTitle}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DailyBarChart title={d.chartClicks} unit={d.clicksUnit} data={traffic.clicks} />
          <DailyBarChart title={d.chartOrders} unit={d.ordersUnit} data={traffic.orders} />
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5">
        <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[19px] font-extrabold tracking-tight">{d.ordersToProcess}</h2>
            <Link
              href="/boutique/commandes"
              className="inline-flex items-center gap-1 text-sm font-semibold no-underline hover:underline"
            >
              {t.common.seeAll}
              <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </div>
          {toProcess.length === 0 ? (
            <p className="m-0 rounded-2xl bg-bg p-4 text-sm text-text-2">{d.noOrders}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {toProcess.map((order) => {
                const affiliate = order.link?.affiliate.fullName;
                return (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-bg p-3.5 transition-colors hover:border-line-strong"
                  >
                    <div className="flex min-w-0 flex-[1_1_190px] flex-col gap-0.5">
                      <strong className="truncate text-[15px]">
                        {order.product.title} × {order.quantity}
                      </strong>
                      <span className="truncate text-[13px] text-muted">
                        {order.number} · {[order.customerName, order.customerCity].filter(Boolean).join(", ")} ·{" "}
                        {affiliate ? `${d.via} ${affiliate.split(" ")[0]}` : d.noAffiliate}
                      </span>
                    </div>
                    {order.commission ? (
                      <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-bold text-gold-ink tabular-nums">
                        {t.common.commission} {grouped(order.commission.affiliateAmount)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted">{d.noCommission}</span>
                    )}
                    <ButtonLink href={`/boutique/commandes/${order.id}`} size="sm" className="min-h-10 font-bold">
                      {d.confirm}
                    </ButtonLink>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[19px] font-extrabold tracking-tight">{d.topAffiliates}</h2>
            <Link href="/boutique/affilies" className="text-sm font-semibold no-underline hover:underline">
              {t.common.seeAll}
            </Link>
          </div>
          {top.length === 0 ? (
            <p className="m-0 rounded-2xl bg-bg p-4 text-sm text-text-2">{d.noTopAffiliates}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {top.map((row) => {
                const name = topProfiles.find((p) => p.id === row.affiliateId)?.fullName ?? "—";
                const [first, last] = name.split(" ");
                return (
                  <li key={row.affiliateId} className="flex items-center gap-3 rounded-2xl bg-bg p-3">
                    <Avatar name={name} size={38} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <strong className="truncate text-sm">
                        {first}
                        {last ? ` ${last.charAt(0)}.` : ""}
                      </strong>
                      <span className="text-xs text-muted">{d.sales(row._count._all)}</span>
                    </div>
                    <strong className="text-sm text-gold-ink tabular-nums">
                      {grouped(row._sum.affiliateAmount ?? 0)}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
