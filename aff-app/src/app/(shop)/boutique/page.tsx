import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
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

/** Tableau de bord boutique (canevas BoutiqueDashboard). */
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{d.dashboard}</h1>
          <span className="text-sm text-muted">{month.charAt(0).toUpperCase() + month.slice(1)}</span>
        </div>
        <ButtonLink href="/boutique/produits/nouveau">
          <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
          {d.addProduct}
        </ButtonLink>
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

      <div className="flex flex-wrap items-stretch gap-4">
        <div className="flex min-w-0 flex-[2_1_380px] flex-wrap items-center justify-between gap-5 rounded-[20px] bg-green-dark p-6 text-white">
          <div className="flex flex-col gap-2">
            <span className="text-sm text-[#cdebe4]">{d.wallet}</span>
            <strong className="font-display text-[38px] leading-none">{formatFcfa(available + locked)}</strong>
            {locked > 0 ? (
              <span className="text-[13px] text-[#cdebe4]">{d.lockedOn(grouped(locked), lockedCount)}</span>
            ) : null}
          </div>
          <ButtonLink href="/boutique/portefeuille" variant="whatsapp" className="min-h-12 px-5 font-bold">
            {d.topup}
          </ButtonLink>
        </div>
        <div className="flex min-w-0 flex-[1_1_240px] flex-col justify-center gap-1.5 rounded-[20px] border-[1.5px] border-gold-border bg-gold-tint p-5">
          <span className="text-sm font-semibold text-gold-ink">{d.trustTitle}</span>
          {trust.validatedRate !== null ? (
            <>
              <strong className="text-[32px] leading-tight text-gold-deep">{trust.validatedRate} %</strong>
              <span className="text-[13px] text-[#4a3700]">{d.trustSub}</span>
            </>
          ) : (
            <>
              <strong className="text-[24px] leading-tight text-gold-deep">{d.trustNew}</strong>
              <span className="text-[13px] text-[#4a3700]">{d.trustNewSub}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard
          label={d.statValidated}
          value={count("VALIDATED")}
          caption={d.statSalesOf(formatFcfa(Number(validatedSales[0]?.total ?? 0)))}
          captionTone="green"
        />
        <StatCard label={d.statToProcess} value={count("NEW")} caption={d.statToProcessSub} captionTone="gold" />
        <StatCard
          label={d.statPaid}
          value={grouped(paidThisMonth._sum.affiliateAmount ?? 0)}
          caption={d.statPaidSub}
        />
        <StatCard
          label={d.statAffiliates}
          value={memberCount("ACCEPTED")}
          caption={memberCount("PENDING") > 0 ? (
            <Link href="/boutique/affilies?onglet=demandes" className="text-gold-text">
              {d.statPending(memberCount("PENDING"))}
            </Link>
          ) : (
            d.statPending(0)
          )}
        />
      </div>

      <section aria-labelledby="traffic-title" className="flex flex-col gap-3">
        <h2 id="traffic-title" className="m-0 text-[19px] font-extrabold">
          {d.trafficTitle}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DailyBarChart title={d.chartClicks} unit={d.clicksUnit} data={traffic.clicks} />
          <DailyBarChart title={d.chartOrders} unit={d.ordersUnit} data={traffic.orders} />
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <section className="flex min-w-0 flex-[3_1_420px] flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-[19px] font-extrabold">{d.ordersToProcess}</h2>
            <Link href="/boutique/commandes" className="text-sm font-semibold">
              {t.common.seeAll}
            </Link>
          </div>
          {toProcess.length === 0 ? (
            <p className="m-0 text-sm text-text-2">{d.noOrders}</p>
          ) : (
            toProcess.map((order) => {
              const affiliate = order.link?.affiliate.fullName;
              return (
                <div key={order.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-bg p-3">
                  <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
                    <strong className="text-[15px]">
                      {order.product.title} × {order.quantity} · {order.number}
                    </strong>
                    <span className="text-[13px] text-muted">
                      {[order.customerName, order.customerCity].filter(Boolean).join(" · ")} ·{" "}
                      {affiliate ? `${d.via} ${affiliate.split(" ")[0]}` : d.noAffiliate}
                    </span>
                  </div>
                  {order.commission ? (
                    <span className="text-[13px] font-semibold text-gold-ink">
                      {t.common.commission} {grouped(order.commission.affiliateAmount)}
                    </span>
                  ) : (
                    <span className="text-[13px] text-muted">{d.noCommission}</span>
                  )}
                  <ButtonLink href={`/boutique/commandes/${order.id}`} size="sm" className="min-h-10 font-bold">
                    {d.confirm}
                  </ButtonLink>
                </div>
              );
            })
          )}
        </section>

        <section className="flex min-w-0 flex-[2_1_280px] flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
          <h2 className="m-0 text-[19px] font-extrabold">{d.topAffiliates}</h2>
          {top.length === 0 ? (
            <p className="m-0 text-sm text-text-2">{d.noTopAffiliates}</p>
          ) : (
            top.map((row) => {
              const name = topProfiles.find((p) => p.id === row.affiliateId)?.fullName ?? "—";
              const [first, last] = name.split(" ");
              return (
                <div key={row.affiliateId} className="flex items-center gap-3">
                  <Avatar name={name} size={36} />
                  <div className="flex flex-1 flex-col">
                    <strong className="text-sm">
                      {first}
                      {last ? ` ${last.charAt(0)}.` : ""}
                    </strong>
                    <span className="text-xs text-muted">{d.sales(row._count._all)}</span>
                  </div>
                  <strong className="text-sm text-gold-ink">{grouped(row._sum.affiliateAmount ?? 0)}</strong>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
