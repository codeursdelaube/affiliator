import type { Metadata } from "next";
import { LogOut, MessageCircle } from "lucide-react";
import { BecomeAffiliateForm, IdentityForm } from "@/app/(affiliate)/affilie/profil/ProfileForms";
import { signOutAction } from "@/app/(public)/connexion/actions";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { t } from "@/lib/i18n/fr";
import { formatPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";

export const metadata: Metadata = { title: "Mon compte" };

export default async function ShopAccountPage() {
  const profile = await requireRole("SHOP");
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="flex items-center gap-4">
        <Avatar name={profile.fullName} size={56} />
        <div className="min-w-0">
          <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">Mon compte</h1>
          <p className="m-0 text-sm text-muted">
            {[profile.email, profile.phone ? formatPhone(profile.phone) : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="m-0 text-lg font-extrabold">{t.profile.identity}</h2>
        <IdentityForm fullName={profile.fullName} city={profile.city ?? ""} />
      </section>
      <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="m-0 text-lg font-extrabold">{t.profile.rolesTitle}</h2>
        {profile.roles.includes("AFFILIATE") ? (
          <ButtonLink href="/affilie" variant="outline" className="self-start">
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
            {t.areas.switchToAffiliate}
          </ButtonLink>
        ) : (
          <BecomeAffiliateForm birthDate={profile.birthDate?.toISOString().slice(0, 10) ?? ""} />
        )}
        <form action={signOutAction} className="border-t border-divider pt-4">
          <button type="submit" className={buttonClass("danger-outline", "md")}>
            <LogOut size={18} strokeWidth={2} aria-hidden="true" />
            {t.areas.logout}
          </button>
        </form>
      </section>
    </div>
  );
}
