import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/ui/Notice";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { db } from "@/server/db";
import { getAccountHistory, getShopWallet } from "@/server/money/queries";
import { isSaspayConfigured } from "@/server/saspay/client";
import { getSettings } from "@/server/settings";
import { requireShop } from "@/server/shop/queries";
import { TopupForm } from "./TopupForm";

export const metadata: Metadata = { title: "Portefeuille" };

const w = t.wallet.shop;

/** Portefeuille boutique : solde, bloqué, recharge SasPay, historique des mouvements. */
export default async function ShopWalletPage({ searchParams }: PageProps<"/boutique/portefeuille">) {
  const { profile } = await requireShop();
  const sp = await searchParams;
  const paymentId = typeof sp.paiement === "string" ? sp.paiement.slice(0, 40) : null;
  const [wallet, history, settings, returned] = await Promise.all([
    getShopWallet(profile.id),
    getAccountHistory(profile.id, "SHOP_AVAILABLE"),
    getSettings(),
    // Retour de la page SasPay : affichage seulement, jamais de crédit ici.
    paymentId
      ? db.payment.findFirst({ where: { id: paymentId, profileId: profile.id }, select: { amount: true, status: true } })
      : Promise.resolve(null),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{w.title}</h1>
        <p className="m-0 text-sm text-muted">{w.intro}</p>
      </div>

      {returned ? (
        <Notice tone={returned.status === "FAILED" ? "danger" : returned.status === "SUCCEEDED" ? "info" : "money"} role="status">
          {returned.status === "SUCCEEDED"
            ? w.returnSucceeded(formatFcfa(returned.amount))
            : returned.status === "FAILED"
              ? w.returnFailed
              : w.returnPending}
        </Notice>
      ) : null}

      <section aria-label={w.available} className="flex flex-col gap-4 rounded-[22px] bg-green-dark p-5 text-white sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-green-pale">{w.available}</span>
            <strong className="font-display text-[36px] leading-none">{formatFcfa(wallet.available)}</strong>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-green-pale">{w.locked}</span>
            <strong className="text-[22px]">{formatFcfa(wallet.locked)}</strong>
          </div>
        </div>
      </section>

      {wallet.available === 0 ? (
        <Notice tone="danger">{w.empty}</Notice>
      ) : wallet.available < settings.shopLowBalanceAlert ? (
        <Notice tone="money">{w.low(formatFcfa(settings.shopLowBalanceAlert))}</Notice>
      ) : null}

      <section aria-labelledby="topup-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
        <h2 id="topup-title" className="m-0 text-[19px] font-extrabold">
          {w.topupTitle}
        </h2>
        <p className="m-0 text-sm text-text-2">{w.topupText}</p>
        {isSaspayConfigured() ? <TopupForm minTopup={settings.minTopup} /> : <Notice tone="info">{w.notConfigured}</Notice>}
      </section>

      {wallet.payments.length > 0 ? (
        <section aria-labelledby="payments-title" className="flex flex-col gap-3">
          <h2 id="payments-title" className="m-0 text-[19px] font-extrabold">
            {w.paymentsTitle}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {wallet.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3.5">
                <span className="text-sm text-muted">{formatDateTime(p.createdAt)}</span>
                <span className="text-sm font-semibold">{w.paymentStatus[p.status]}</span>
                <strong className="tabular-nums">{formatFcfa(p.amount)}</strong>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="history-title" className="flex flex-col gap-3">
        <h2 id="history-title" className="m-0 text-[19px] font-extrabold">
          {w.historyTitle}
        </h2>
        {history.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{w.historyEmpty}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {history.map((line) => (
              <li key={line.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
                <div className="flex min-w-0 flex-1 flex-col">
                  <strong className="text-[15px]">{w.types[line.transaction.type] ?? line.transaction.type}</strong>
                  <span className="truncate text-xs text-muted">
                    {formatDateTime(line.createdAt)}
                    {line.orderNumber ? " · " : ""}
                    {line.orderNumber ? (
                      <Link href={`/boutique/commandes?q=${line.orderNumber}`}>{line.orderNumber}</Link>
                    ) : null}
                    {line.transaction.memo ? ` · ${line.transaction.memo}` : ""}
                  </span>
                </div>
                <strong className={`tabular-nums ${line.amount > 0 ? "text-green-dark" : "text-danger"}`}>
                  {line.amount > 0 ? "+" : "−"}
                  {formatFcfa(Math.abs(line.amount))}
                </strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
