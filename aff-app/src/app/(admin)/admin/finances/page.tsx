import type { Metadata } from "next";
import { CircleAlert, CircleCheck, Download } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/StatCard";
import { PayoutStatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { maskPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getFinances, getRecentLedgerLines, getRecentPayouts } from "@/server/admin/queries";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { PageTitle } from "../AdminUi";
import { AdjustmentForm } from "./AdjustmentForm";

export const metadata: Metadata = { title: "Finances" };

const f = t.admin.finances;

function signed(amount: number) {
  return `${amount > 0 ? "+" : amount < 0 ? "−" : ""}${formatFcfa(Math.abs(amount))}`;
}

/** Finances : santé du grand livre, chiffres clés, retraits et dernières écritures, export CSV. */
export default async function AdminFinancesPage() {
  await requireRole("ADMIN");
  const [fin, payouts, lines, settings, shops] = await Promise.all([
    getFinances(),
    getRecentPayouts(),
    getRecentLedgerLines(),
    getSettings(),
    db.shop.findMany({
      select: {
        id: true,
        name: true,
        owner: { select: { ledgerAccounts: { where: { kind: "SHOP_AVAILABLE" }, select: { balance: true } } } },
      },
      orderBy: { name: "asc" },
    }),
  ]);
  const shopOptions = shops.map((s) => ({
    id: s.id,
    name: s.name,
    balance: s.owner.ledgerAccounts[0]?.balance ?? 0,
  }));
  const rate = `${(settings.platformRateBps / 100).toLocaleString("fr-FR")} %`;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        title={f.title}
        aside={
          <a href="/admin/finances/export" className={buttonClass("outline", "sm")} download>
            <Download size={16} aria-hidden="true" />
            {f.export}
          </a>
        }
      />

      {fin.health.balanced ? (
        <p className="m-0 inline-flex items-center gap-2 self-start rounded-full bg-wa-soft px-4 py-2 text-sm font-semibold text-green-dark">
          <CircleCheck size={18} aria-hidden="true" />
          {f.balanced}
        </p>
      ) : (
        <p role="alert" className="m-0 inline-flex items-center gap-2 self-start rounded-full bg-danger-soft px-4 py-2 text-sm font-semibold text-danger">
          <CircleAlert size={18} aria-hidden="true" />
          {f.unbalanced(formatFcfa(fin.health.sum), fin.health.mismatches.length)}
        </p>
      )}

      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
        <StatCard label={f.topups} value={formatFcfa(fin.topups.amount)} caption={f.topupsCaption(fin.topups.count)} />
        <StatCard
          label={f.validated}
          value={<span className="text-gold-text">{formatFcfa(fin.validated.amount)}</span>}
          caption={f.validatedCaption(fin.validated.count)}
          captionTone="gold"
        />
        <StatCard label={f.revenue} value={formatFcfa(fin.revenue)} caption={f.revenueCaption(rate)} captionTone="green" />
        <StatCard label={f.payouts} value={formatFcfa(fin.payouts.amount)} caption={f.payoutsCaption(fin.payouts.count)} />
      </div>

      <section aria-labelledby="held-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
        <h2 id="held-title" className="m-0 text-[19px] font-extrabold">
          {f.heldTitle}
        </h2>
        <dl className="m-0 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
          {(
            [
              [f.shopAvailable, fin.held.shopAvailable],
              [f.shopLocked, fin.held.shopLocked],
              [f.affiliateAvailable, fin.held.affiliateAvailable],
              [f.payoutPending, fin.held.payoutPending],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-[13px] text-muted">{label}</dt>
              <dd className="m-0 text-[17px] font-bold">{formatFcfa(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="adjust-title" className="flex flex-col gap-3">
        <h2 id="adjust-title" className="m-0 text-[19px] font-extrabold">
          Ajustement manuel (solde boutique)
        </h2>
        <p className="m-0 text-sm text-text-2">
          Pour aligner le grand livre avec un retrait ou une correction effectué directement dans SasPay. Chaque écriture
          est immuable et tracée dans le journal d&apos;audit.
        </p>
        <AdjustmentForm shops={shopOptions} />
      </section>

      <section aria-labelledby="payouts-title" className="flex flex-col gap-3">
        <h2 id="payouts-title" className="m-0 text-[19px] font-extrabold">
          {f.payoutsTitle}
        </h2>
        {payouts.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{f.payoutsNone}</p>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-line bg-surface">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-4 py-3 font-semibold">{f.colAffiliate}</th>
                  <th className="px-4 py-3 font-semibold">{f.colTo}</th>
                  <th className="px-4 py-3 font-semibold">{f.colRef}</th>
                  <th className="px-4 py-3 text-right font-semibold">{f.colAmount}</th>
                  <th className="px-4 py-3 font-semibold">{f.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="px-4 py-3">
                      <span className="block font-semibold">{p.profile.fullName}</span>
                      <span className="text-xs text-muted">{formatDateTime(p.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {p.method} · {maskPhone(p.phone)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{p.providerRef ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatFcfa(p.amount)}</td>
                    <td className="px-4 py-3">
                      {p.status === "FAILED" ? (
                        <span className="text-xs font-semibold text-danger" title={p.failureReason ?? undefined}>
                          {f.failedReturned}
                        </span>
                      ) : (
                        <PayoutStatusBadge status={p.status} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="ledger-title" className="flex flex-col gap-3">
        <h2 id="ledger-title" className="m-0 text-[19px] font-extrabold">
          {f.ledgerTitle}
        </h2>
        {lines.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{t.admin.common.empty}</p>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-line bg-surface">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-4 py-3 font-semibold">{f.colTime}</th>
                  <th className="px-4 py-3 font-semibold">{f.colOperation}</th>
                  <th className="px-4 py-3 font-semibold">{f.colAccount}</th>
                  <th className="px-4 py-3 text-right font-semibold">{f.colAmount}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.id} className="border-t border-line">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-muted">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      {f.txTypes[l.type] ?? l.type}
                      {l.orderNumber ? <span className="ml-1.5 font-mono text-xs text-muted">{l.orderNumber}</span> : null}
                    </td>
                    <td className="px-4 py-2.5">
                      {l.owner ? `${l.owner} · ` : ""}
                      {f.accounts[l.kind]}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono font-semibold ${l.amount < 0 ? "text-danger" : "text-green-dark"}`}
                    >
                      {signed(l.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
