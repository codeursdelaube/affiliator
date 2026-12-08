import type { Metadata } from "next";
import { BadgeCheck, Clock } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";
import { splitE164 } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getOwnShop } from "@/server/shop/queries";
import { ShopForm } from "./ShopForm";

export const metadata: Metadata = { title: "Paramètres de la boutique" };

const s = t.shop.settings;

export default async function ShopSettingsPage() {
  const profile = await requireRole("SHOP");
  const shop = await getOwnShop(profile.id);
  const phone = splitE164(shop?.whatsapp ?? profile.phone);

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{shop ? s.title : s.createTitle}</h1>
        {shop ? null : <p className="m-0 text-text-2">{s.createText}</p>}
      </div>

      {shop ? (
        <section
          className={`flex items-start gap-3 rounded-[18px] border p-4 ${shop.verified ? "border-wa-line bg-wa-tint" : "border-line bg-surface"}`}
        >
          {shop.verified ? (
            <BadgeCheck size={22} strokeWidth={2} className="flex-none text-green-dark" aria-hidden="true" />
          ) : (
            <Clock size={22} strokeWidth={2} className="flex-none text-muted" aria-hidden="true" />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <strong className="text-[15px]">{shop.verified ? s.verified : s.notVerified}</strong>
            <span className="text-[13px] text-text-2">{shop.verified ? s.verifiedText : s.notVerifiedText}</span>
          </div>
          <ButtonLink href={`/b/${shop.slug}`} variant="outline" size="sm" className="flex-none">
            {t.shop.viewStorefront}
          </ButtonLink>
        </section>
      ) : null}

      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <ShopForm
          isNew={!shop}
          initial={{
            name: shop?.name ?? "",
            slug: shop?.slug ?? "",
            description: shop?.description ?? "",
            city: shop?.city ?? profile.city ?? "",
            country: phone.country,
            national: phone.national,
            logoUrl: shop?.logoUrl ?? null,
          }}
        />
      </section>
    </div>
  );
}
