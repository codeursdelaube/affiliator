import type { Metadata } from "next";
import Link from "next/link";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { formatDate, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { getModeration } from "@/server/admin/queries";
import { blockProductAction, dismissReportAction, unblockProductAction } from "../actions";
import { AdminForm } from "../AdminForm";
import { PageTitle } from "../AdminUi";

export const metadata: Metadata = { title: "Modération" };

const m = t.admin.moderation;

type ProductLite = {
  id: string;
  title: string;
  price: number;
  images: { url: string }[];
  shop: { name: string; slug: string };
};

function ProductLine({ product, meta }: { product: ProductLite; meta?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <ProductThumb url={product.images[0]?.url} alt={product.title} sizes="64px" className="w-16 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <strong className="text-[15px]">{product.title}</strong>
        <span className="text-sm text-text-2">
          {formatFcfa(product.price)} ·{" "}
          <Link href={`/b/${product.shop.slug}`} target="_blank">
            {product.shop.name}
          </Link>
        </span>
        {meta}
      </div>
    </div>
  );
}

function BlockForm({ productId }: { productId: string }) {
  return (
    <AdminForm
      action={blockProductAction}
      fields={{ productId }}
      label={m.block}
      variant="danger-outline"
      confirm={m.blockConfirm}
      reason
      reasonPlaceholder={t.admin.common.reasonPlaceholder}
    />
  );
}

/** Signalements, produits retirés et derniers produits publiés. */
export default async function AdminModerationPage() {
  await requireRole("ADMIN");
  const { reports, blocked, recent } = await getModeration();

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={m.title} intro={m.intro} />

      <section aria-labelledby="reports-title" className="flex flex-col gap-3">
        <h2 id="reports-title" className="m-0 text-[19px] font-extrabold">
          {m.reportsTitle}
        </h2>
        {reports.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{m.reportsNone}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 md:flex-row">
                <ProductLine
                  product={r.product}
                  meta={
                    <>
                      <span className="text-sm">« {r.reason} »</span>
                      <span className="text-xs text-muted">{m.reportedAt(formatDate(r.createdAt))}</span>
                    </>
                  }
                />
                <div className="flex flex-col gap-2 md:w-[280px]">
                  {r.product.blockedAt ? null : <BlockForm productId={r.product.id} />}
                  <AdminForm action={dismissReportAction} fields={{ reportId: r.id }} label={m.dismiss} variant="ghost" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="blocked-title" className="flex flex-col gap-3">
        <h2 id="blocked-title" className="m-0 text-[19px] font-extrabold">
          {m.blockedTitle}
        </h2>
        {blocked.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{m.blockedNone}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {blocked.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 md:flex-row">
                <ProductLine
                  product={p}
                  meta={
                    <>
                      {p.blockReason ? <span className="text-sm">« {p.blockReason} »</span> : null}
                      {p.blockedAt ? <span className="text-xs text-danger">{m.blockedAt(formatDate(p.blockedAt))}</span> : null}
                    </>
                  }
                />
                <div className="flex flex-col gap-2 md:w-[280px]">
                  <AdminForm action={unblockProductAction} fields={{ productId: p.id }} label={m.unblock} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-title" className="flex flex-col gap-3">
        <h2 id="recent-title" className="m-0 text-[19px] font-extrabold">
          {m.recentTitle}
        </h2>
        {recent.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{t.admin.common.empty}</p>
        ) : (
          <ul className="m-0 grid grid-cols-1 list-none gap-3 p-0 md:grid-cols-2">
            {recent.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4">
                <ProductLine
                  product={p}
                  meta={<span className="text-xs text-muted">{formatDate(p.createdAt)}</span>}
                />
                <BlockForm productId={p.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
