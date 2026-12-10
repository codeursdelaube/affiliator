import type { Metadata } from "next";
import { addHours } from "date-fns";
import { LogOut, Store } from "lucide-react";
import { signOutAction } from "@/app/(public)/connexion/actions";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Notice } from "@/components/ui/Notice";
import { PAYOUT_PHONE_COOLDOWN_HOURS } from "@/config/settings";
import { formatDate, formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { formatPhone } from "@/lib/phone";
import { ageOn, canWithdrawByAge } from "@/lib/profile-rules";
import { requireRole } from "@/server/auth";
import { addShopRoleAction } from "./actions";
import { IdentityForm, PayoutPhoneForm } from "./ProfileForms";

export const metadata: Metadata = { title: "Mon profil" };

export default async function AffiliateProfilePage() {
  const profile = await requireRole("AFFILIATE");
  const unlockAt = profile.payoutPhoneChangedAt
    ? addHours(profile.payoutPhoneChangedAt, PAYOUT_PHONE_COOLDOWN_HOURS)
    : null;
  const blocked = unlockAt && unlockAt > new Date();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Avatar name={profile.fullName} size={56} />
        <div className="min-w-0">
          <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{t.profile.title}</h1>
          <p className="m-0 text-sm text-muted">
            {[profile.email, profile.phone ? formatPhone(profile.phone) : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
          <h2 className="m-0 text-lg font-extrabold">{t.profile.identity}</h2>
          <IdentityForm fullName={profile.fullName} city={profile.city ?? ""} />
          <div className="border-t border-divider pt-4 text-sm">
            <span className="font-semibold">{t.profile.birthTitle} : </span>
            {profile.birthDate ? (
              <span>
                {ageOn(profile.birthDate)} ans ({formatDate(profile.birthDate)})
              </span>
            ) : (
              <span className="text-muted">{t.profile.birthMissing}</span>
            )}
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-3 rounded-[20px] border border-gold-border bg-gold-tint p-5 sm:p-6">
            <h2 className="m-0 text-lg font-extrabold">{t.profile.promoTitle}</h2>
            <p className="m-0 text-sm text-text-2">{t.profile.promoText}</p>
            <strong className="self-start rounded-lg bg-gold-soft px-3 py-1.5 font-display text-2xl tracking-wide text-gold-ink">
              {profile.promoCode ?? "—"}
            </strong>
          </section>

          <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
            <h2 className="m-0 text-lg font-extrabold">{t.profile.payoutTitle}</h2>
            <p className="m-0 text-sm text-text-2">{t.profile.payoutText}</p>
            <strong className="text-lg">
              {profile.payoutPhone ? formatPhone(profile.payoutPhone) : "—"}
            </strong>
            {blocked && unlockAt ? (
              <Notice tone="money" role="status">
                {t.profile.payoutBlockedUntil} {formatDateTime(unlockAt)}.
              </Notice>
            ) : null}
            {!canWithdrawByAge(profile.birthDate) ? <Notice tone="money">{t.welcome.under18}</Notice> : null}
            <PayoutPhoneForm />
          </section>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="m-0 text-lg font-extrabold">{t.profile.rolesTitle}</h2>
        <div className="flex flex-wrap gap-3">
          {profile.roles.includes("SHOP") ? (
            <ButtonLink href="/boutique" variant="outline">
              <Store size={18} strokeWidth={2} aria-hidden="true" />
              {t.areas.switchToShop}
            </ButtonLink>
          ) : (
            <form action={addShopRoleAction}>
              <button type="submit" className={buttonClass("outline", "md")}>
                <Store size={18} strokeWidth={2} aria-hidden="true" />
                {t.profile.addShop}
              </button>
            </form>
          )}
          <form action={signOutAction}>
            <button type="submit" className={buttonClass("danger-outline", "md")}>
              <LogOut size={18} strokeWidth={2} aria-hidden="true" />
              {t.areas.logout}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
