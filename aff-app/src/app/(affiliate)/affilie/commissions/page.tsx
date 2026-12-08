import type { Metadata } from "next";
import { SquareCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterPills } from "@/components/ui/FilterPills";
import { CommissionStatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import {
  COMMISSION_FILTERS,
  getAffiliateCommissions,
  type CommissionFilter,
} from "@/server/affiliate/queries";

export const metadata: Metadata = { title: "Mes commissions" };

const c = t.affiliate.commissions;

export default async function CommissionsPage({ searchParams }: PageProps<"/affilie/commissions">) {
  const profile = await requireRole("AFFILIATE");
  const raw = (await searchParams).statut;
  const filter: CommissionFilter = (COMMISSION_FILTERS as readonly string[]).includes(String(raw))
    ? (raw as CommissionFilter)
    : "toutes";
  const { rows, counts } = await getAffiliateCommissions(profile.id, filter);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{c.title}</h1>
        <p className="m-0 text-sm text-muted">{c.intro}</p>
      </div>

      <FilterPills
        label={c.title}
        items={COMMISSION_FILTERS.map((f) => ({
          href: f === "toutes" ? "/affilie/commissions" : `/affilie/commissions?statut=${f}`,
          label: c.filters[f],
          count: counts[f],
          active: f === filter,
        }))}
      />

      {rows.length === 0 ? (
        <EmptyState icon={SquareCheck} title={c.emptyTitle} text={c.emptyText} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-surface p-3.5"
            >
              <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                <strong className="truncate text-[15px]">
                  {row.order.product.title} {c.quantity(row.order.quantity)}
                </strong>
                <span className="text-xs text-muted">
                  {row.order.number} · {row.order.shop.name} · {formatDate(row.createdAt)}
                  {row.order.attributedVia ? ` · ${c.via[row.order.attributedVia]}` : ""}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <strong
                  className={`text-[15px] tabular-nums ${row.status === "RELEASED" ? "text-muted line-through" : "text-gold-ink"}`}
                >
                  +{formatFcfa(row.affiliateAmount)}
                </strong>
                <div className="flex items-center gap-2">
                  {row.status === "MATURING" && row.maturesAt ? (
                    <span className="text-xs text-muted">{c.freeOn(formatDate(row.maturesAt))}</span>
                  ) : null}
                  <CommissionStatusBadge status={row.status} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
