import type { Metadata } from "next";
import Link from "next/link";
import { Link2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { getAffiliateLinks } from "@/server/affiliate/queries";

export const metadata: Metadata = { title: "Mes liens" };

const l = t.affiliate.links;

export default async function LinksPage() {
  const profile = await requireRole("AFFILIATE");
  const links = await getAffiliateLinks(profile.id);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{l.title}</h1>
        <p className="m-0 text-sm text-muted">{l.intro}</p>
      </div>

      {links.length === 0 ? (
        <EmptyState
          icon={Link2}
          title={l.emptyTitle}
          text={l.emptyText}
          action={<ButtonLink href="/affilie/catalogue">{t.affiliate.dashboard.seeCatalog}</ButtonLink>}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {links.map((link) => (
            <li
              key={link.id}
              className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-3.5"
            >
              <div className="flex items-center gap-3">
                <ProductThumb
                  url={link.product.images[0]?.url}
                  alt=""
                  sizes="56px"
                  className="w-14 flex-none"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  {link.product.visible && !link.product.blockedAt ? (
                    <Link
                      href={`/affilie/catalogue/${link.product.id}`}
                      className="truncate text-[15px] font-semibold text-text no-underline"
                    >
                      {link.product.title}
                    </Link>
                  ) : (
                    <span className="truncate text-[15px] font-semibold text-muted">
                      {link.product.title} · {l.hidden}
                    </span>
                  )}
                  <span className="truncate text-xs text-muted">
                    {formatFcfa(link.product.price)} · {link.product.shop.name}
                  </span>
                </div>
                <CopyButton value={link.url} variant="outline" className="min-h-10 px-3 text-sm" />
              </div>
              <dl className="m-0 grid grid-cols-4 gap-2 text-center">
                <Stat label={l.clicks} value={String(link.clicks)} />
                <Stat label={l.orders} value={String(link.orders)} />
                <Stat label={l.pending} value={formatFcfa(link.pending).replace(" FCFA", "")} />
                <Stat label={l.earned} value={formatFcfa(link.earned).replace(" FCFA", "")} gold />
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="flex flex-col rounded-xl bg-bg px-1 py-2">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className={`m-0 text-[15px] font-bold tabular-nums ${gold ? "text-gold-ink" : ""}`}>{value}</dd>
    </div>
  );
}
