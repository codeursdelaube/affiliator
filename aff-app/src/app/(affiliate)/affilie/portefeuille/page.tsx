import type { Metadata } from "next";
import { addHours } from "date-fns";
import { Notice } from "@/components/ui/Notice";
import { PayoutStatusBadge } from "@/components/ui/StatusBadge";
import { networksFor } from "@/config/saspay";
import { MIN_PAYOUT_AGE, PAYOUT_PHONE_COOLDOWN_HOURS } from "@/config/settings";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { payoutBlock } from "@/lib/payout-rules";
import { formatPhone, splitE164 } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getAffiliateMoney } from "@/server/affiliate/queries";
import { db } from "@/server/db";
import { isSaspayConfigured } from "@/server/saspay/client";
import { getSettings } from "@/server/settings";
import { env } from "@/lib/env";
import { isWhatsappConfigured } from "@/server/whatsapp";
import { PayoutForm, VerifyPhoneForm } from "./WalletForms";

export const metadata: Metadata = { title: "Mes gains" };

const a = t.wallet.affiliate;

/** Mes gains (canevas) : 3 tuiles, vérification du numéro, retrait, historique. */
export default async function AffiliateWalletPage() {
  const profile = await requireRole("AFFILIATE");
  const [money, settings, payouts] = await Promise.all([
    getAffiliateMoney(profile.id),
    getSettings(),
    db.payout.findMany({
      where: { profileId: profile.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, amount: true, phone: true, status: true, createdAt: true },
    }),
  ]);
  const open = payouts.some((p) => ["AWAITING_REVIEW", "PENDING", "PROCESSING"].includes(p.status));
  const phoneLabel = profile.payoutPhone ? formatPhone(profile.payoutPhone) : "—";
  const now = new Date();
  // Blocages indépendants du montant (affichés d'emblée) ; le montant est contrôlé à l'envoi.
  const block = payoutBlock({
    amount: Math.max(money.available, settings.minPayout),
    available: Math.max(money.available, settings.minPayout),
    minPayout: settings.minPayout,
    hasOpenPayout: open,
    payoutPhone: profile.payoutPhone,
    payoutPhoneChangedAt: profile.payoutPhoneChangedAt,
    birthDate: profile.birthDate,
    now,
    cooldownHours: PAYOUT_PHONE_COOLDOWN_HOURS,
    minAge: MIN_PAYOUT_AGE,
  });
  const b = a.blocks;
  const blockedMessage =
    block === null
      ? money.available < settings.minPayout
        ? b.below_min(formatFcfa(settings.minPayout))
        : null
      : block === "phone_cooldown"
        ? b.phone_cooldown(formatDateTime(addHours(profile.payoutPhoneChangedAt!, PAYOUT_PHONE_COOLDOWN_HOURS)))
        : block === "below_min"
          ? b.below_min(formatFcfa(settings.minPayout))
          : b[block];
  const { country } = splitE164(profile.payoutPhone);

  return (
    <div className="flex flex-col gap-5">
      <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{a.title}</h1>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-[18px] border-[1.5px] border-gold-line bg-gold-tint p-4">
          <span className="text-sm text-gold-ink">{a.available}</span>
          <strong className="font-display text-[30px] leading-none text-gold-ink">{formatFcfa(money.available)}</strong>
        </div>
        <div className="flex flex-col gap-1 rounded-[18px] border border-line bg-surface p-4">
          <span className="text-sm text-muted">{a.pending}</span>
          <strong className="text-[22px]">{formatFcfa(money.pending)}</strong>
          <span className="text-xs text-muted">{a.pendingHelp}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-[18px] border border-line bg-surface p-4">
          <span className="text-sm text-muted">{a.withdrawn}</span>
          <strong className="text-[22px]">{formatFcfa(money.withdrawn)}</strong>
        </div>
      </div>

      {profile.payoutPhone && !profile.payoutPhoneVerifiedAt ? (
        <section aria-labelledby="verify-title" className="flex flex-col gap-2 rounded-[18px] border border-line bg-surface p-5">
          <h2 id="verify-title" className="m-0 text-[19px] font-extrabold">
            {a.verifyTitle}
          </h2>
          <VerifyPhoneForm phoneLabel={phoneLabel} whatsapp={isWhatsappConfigured()} sms={!!env().BREVO_API_KEY || env().NODE_ENV !== "production"} />
        </section>
      ) : null}

      <section aria-labelledby="withdraw-title" className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-5">
        <h2 id="withdraw-title" className="m-0 text-[19px] font-extrabold">
          {a.withdrawTitle}
        </h2>
        {isSaspayConfigured() ? (
          <PayoutForm
            available={money.available}
            minPayout={settings.minPayout}
            phoneLabel={phoneLabel}
            networks={networksFor(country)}
            defaultNetwork={profile.payoutNetwork}
            blockedMessage={blockedMessage}
          />
        ) : (
          <Notice tone="info">{a.notConfigured}</Notice>
        )}
      </section>

      <section aria-labelledby="history-title" className="flex flex-col gap-3">
        <h2 id="history-title" className="m-0 text-[19px] font-extrabold">
          {a.historyTitle}
        </h2>
        {payouts.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{a.historyEmpty}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
                <div className="flex min-w-0 flex-1 flex-col">
                  <strong className="tabular-nums">− {formatFcfa(p.amount)}</strong>
                  <span className="text-xs text-muted">
                    {formatDateTime(p.createdAt)} · {formatPhone(p.phone)}
                  </span>
                </div>
                <PayoutStatusBadge status={p.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
