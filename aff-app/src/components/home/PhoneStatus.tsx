import Image from "next/image";
import { APP_DOMAIN } from "@/config/settings";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";

/** Téléphone stylisé : un statut WhatsApp qui partage un produit avec le lien de l'affilié. */
export function PhoneStatus() {
  const p = t.home.phone;
  return (
    <figure
      className="m-0 w-full max-w-[340px] rounded-[36px] bg-text p-3"
      aria-label="Exemple de statut WhatsApp avec un lien Affiliator"
    >
      <div className="overflow-hidden rounded-[26px] bg-wa-chat">
        <div className="flex items-center gap-3 bg-green-dark px-[18px] py-4 text-white">
          <span
            className="flex size-9 items-center justify-center rounded-full bg-wa font-bold text-green-ink"
            aria-hidden="true"
          >
            A
          </span>
          <div className="flex flex-col">
            <strong className="text-[15px]">{p.statusOf}</strong>
            <span className="text-xs opacity-85">{p.ago}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3 p-[18px]">
          <div className="overflow-hidden rounded-[14px] bg-surface">
            <div className="relative h-[170px] bg-photo">
              <Image
                src="/images/products/sac-osier.webp"
                alt={p.productTitle}
                fill
                priority
                sizes="316px"
                className="object-cover"
              />
            </div>
            <div className="flex flex-col gap-1.5 p-3.5">
              <strong className="text-base">{p.productTitle}</strong>
              <span className="text-xl font-extrabold text-green-dark">{formatFcfa(p.productPrice)}</span>
              <span className="text-[13px] text-green-dark underline">
                {APP_DOMAIN}/p/{p.linkCode}
              </span>
            </div>
          </div>
          <p className="m-0 max-w-[220px] self-end rounded-xl bg-wa-bubble px-3 py-2.5 text-sm">{p.bubble}</p>
          <div className="flex items-center justify-between gap-2 rounded-[14px] border-[1.5px] border-gold-border bg-gold-soft px-3.5 py-3">
            <span className="text-[13px] font-semibold text-gold-ink">{p.commissionLabel}</span>
            <strong className="text-lg whitespace-nowrap text-gold-deep">+{formatFcfa(p.commission)}</strong>
          </div>
        </div>
      </div>
    </figure>
  );
}
