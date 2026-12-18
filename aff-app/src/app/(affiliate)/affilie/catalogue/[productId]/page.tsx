import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { buttonClass } from "@/components/ui/Button";
import { CopyButton, CopyField } from "@/components/ui/CopyButton";
import { EarnBadge } from "@/components/ui/EarnBadge";
import { Notice } from "@/components/ui/Notice";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { catalogAction, shareMessage } from "@/lib/affiliate";
import { formatFcfa } from "@/lib/format";
import { slugify } from "@/lib/slug";
import { t } from "@/lib/i18n/fr";
import { countryOfPhone } from "@/lib/phone";
import { formatDelay } from "@/lib/trust";
import { requireRole } from "@/server/auth";
import { ensureAffiliateLink, getKitProduct, linkUrl } from "@/server/affiliate/queries";
import { joinProgramAction } from "../actions";
import { SharePhotos, ShareText, StatusVisual, WhatsAppShareButton } from "./ShareKit";

export const metadata: Metadata = { title: "Kit de partage" };

const k = t.affiliate.kit;
const c = t.affiliate.catalog;

export default async function KitPage({ params }: PageProps<"/affilie/catalogue/[productId]">) {
  const profile = await requireRole("AFFILIATE");
  const { productId } = await params;
  const product = await getKitProduct(profile.id, productId, countryOfPhone(profile.phone).dial);
  if (!product) notFound();

  const action = catalogAction(product.membership);
  const price = formatFcfa(product.price);
  const { trust } = product.shop;

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/affilie/catalogue">{k.back}</BackLink>

      <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-4 sm:flex-row sm:p-5">
        <ProductThumb
          url={product.images[0]?.url}
          alt={product.title}
          sizes="(min-width: 640px) 200px, 100vw"
          className="w-full flex-none sm:w-[200px]"
          priority
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="m-0 text-[24px] leading-tight font-extrabold md:text-[28px]">{product.title}</h1>
          <strong className="text-xl text-green-dark">{price}</strong>
          <div className="flex flex-wrap items-center gap-2">
            <EarnBadge amount={product.earn} />
            <span className="text-sm text-muted">{k.perSale}</span>
          </div>
          <div className="mt-1 flex flex-col gap-0.5 text-sm text-text-2">
            <span className="flex items-center gap-1.5 font-semibold text-text">
              {product.shop.name}
              {product.shop.verified ? (
                <BadgeCheck size={16} strokeWidth={2.2} className="text-green-dark" aria-label={c.verified} />
              ) : null}
            </span>
            <span>
              {k.shopTrust} :{" "}
              {[
                trust.validatedRate !== null ? c.trustRate(trust.validatedRate) : c.trustNew,
                trust.avgConfirmHours !== null ? k.confirmDelay(formatDelay(trust.avgConfirmHours)) : null,
                trust.disputes > 0 ? k.disputes(trust.disputes) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          {product.description ? (
            <p className="m-0 line-clamp-4 text-sm whitespace-pre-line text-text-2">{product.description}</p>
          ) : null}
        </div>
      </section>

      {!product.available ? <Notice tone="danger">{k.outOfStock}</Notice> : null}
      {!product.shopHasBalance ? <Notice tone="money">{k.noBalance}</Notice> : null}

      {action === "share" ? (
        <Kit
          affiliateId={profile.id}
          promoCode={profile.promoCode}
          product={{ ...product, priceLabel: price }}
        />
      ) : action === "join" ? (
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 text-lg font-extrabold">{k.joinTitle}</h2>
          <p className="m-0 text-sm text-text-2">
            {product.requiresApproval ? k.joinApprovalText : k.joinText}
          </p>
          <form action={joinProgramAction}>
            <input type="hidden" name="productId" value={product.id} />
            <button type="submit" className={buttonClass("primary", "lg", "w-full sm:w-auto")}>
              {k.join}
            </button>
          </form>
        </section>
      ) : (
        <Notice tone={action === "pending" ? "info" : "danger"} role="status">
          <strong className="block">{action === "pending" ? k.pendingTitle : k.blockedTitle}</strong>
          {action === "pending" ? k.pendingText : k.blockedText}
        </Notice>
      )}
    </div>
  );
}

async function Kit({
  affiliateId,
  promoCode,
  product,
}: {
  affiliateId: string;
  promoCode: string | null;
  product: NonNullable<Awaited<ReturnType<typeof getKitProduct>>> & { priceLabel: string };
}) {
  const link = await ensureAffiliateLink(affiliateId, product.id);
  const url = linkUrl(link.code);
  const text = shareMessage({
    title: product.title,
    price: product.priceLabel,
    shopName: product.shop.name,
    link: url,
    promoCode,
  });
  const images = product.images.map((i) => i.url);
  const slug = slugify(product.title);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 text-lg font-extrabold">{k.linkTitle}</h2>
          <CopyField value={url} />
          <p className="m-0 text-[13px] text-muted">{k.linkHelp}</p>
        </section>

        {promoCode ? (
          <section className="flex flex-col gap-3 rounded-[20px] border border-gold-border bg-gold-tint p-5">
            <h2 className="m-0 text-lg font-extrabold">{k.promoTitle}</h2>
            <div className="flex flex-wrap items-center gap-3">
              <strong className="rounded-lg bg-gold-soft px-3 py-1.5 font-display text-2xl tracking-wide text-gold-ink">
                {promoCode}
              </strong>
              <CopyButton value={promoCode} variant="outline" />
            </div>
            <p className="m-0 text-[13px] text-gold-ink">{k.promoHelp}</p>
          </section>
        ) : null}

        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 text-lg font-extrabold">{k.textTitle}</h2>
          <ShareText text={text} />
        </section>
      </div>

      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 text-lg font-extrabold">{k.visualTitle}</h2>
          <StatusVisual
            title={product.title}
            price={product.priceLabel}
            shortLink={url.replace(/^https?:\/\//, "")}
            images={images}
            slug={slug}
          />
        </section>

        {images.length > 0 ? (
          <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
            <h2 className="m-0 text-lg font-extrabold">{k.photosTitle}</h2>
            <p className="m-0 text-sm text-text-2">{k.photosHelp}</p>
            <SharePhotos images={images} slug={slug} text={text} />
          </section>
        ) : null}

        <WhatsAppShareButton text={text} />
        <Notice tone="info">{k.antiSpam}</Notice>
      </div>
    </div>
  );
}
