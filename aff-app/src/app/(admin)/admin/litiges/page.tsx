import type { Metadata } from "next";
import { CommissionStatusBadge, OrderStatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { formatPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getDisputes } from "@/server/admin/queries";
import { resolveDisputeAction } from "../actions";
import { AdminForm } from "../AdminForm";
import { PageTitle, Pill } from "../AdminUi";

export const metadata: Metadata = { title: "Litiges" };

const d = t.admin.disputes;

type Dispute = Awaited<ReturnType<typeof getDisputes>>["open"][number];

function DisputeFacts({ dispute }: { dispute: Dispute }) {
  const { order } = dispute;
  const commission = order.commission;
  const steps = [
    order.confirmedAt ? `${t.status.order.CONFIRMED} ${formatDateTime(order.confirmedAt)}` : null,
    order.deliveredAt ? `${t.status.order.DELIVERED} ${formatDateTime(order.deliveredAt)}` : null,
    order.receivedAt ? `${t.status.order.RECEIVED} ${formatDateTime(order.receivedAt)}` : null,
  ].filter(Boolean);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="font-mono text-[16px]">{order.number}</strong>
        <OrderStatusBadge status={order.status} />
        {commission ? <CommissionStatusBadge status={commission.status} /> : null}
      </div>
      <span>
        {order.product.title} × {order.quantity} · {d.amount} {formatFcfa(order.unitPrice * order.quantity)}
      </span>
      <span className="text-text-2">
        {d.shop} : {order.shop.name} · {d.customer} : {order.customerName} ({formatPhone(order.customerPhone)})
      </span>
      <span className="text-text-2">
        {d.affiliate} :{" "}
        {commission?.affiliate
          ? `${commission.affiliate.fullName}${commission.affiliate.phone ? ` (${formatPhone(commission.affiliate.phone)})` : ""}`
          : d.noAffiliate}
      </span>
      {commission ? (
        <span className="text-text-2">{d.commission(formatFcfa(commission.affiliateAmount), formatFcfa(commission.platformFee))}</span>
      ) : null}
      {steps.length ? (
        <span className="text-xs text-muted">
          {d.timeline} : {steps.join(" · ")}
        </span>
      ) : null}
      <div className="rounded-2xl bg-danger-soft p-3">
        <span className="text-xs font-semibold text-danger">{d.reason}</span>
        <p className="m-0 mt-1 whitespace-pre-line text-text">{dispute.reason}</p>
      </div>
    </div>
  );
}

/** Litiges : la commission est gelée ; l'admin tranche (payer l'affilié ou rendre à la boutique). */
export default async function AdminDisputesPage() {
  await requireRole("ADMIN");
  const { open, closed } = await getDisputes();

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={d.title} intro={d.intro} />

      {open.length === 0 ? (
        <p className="m-0 text-sm text-text-2">{d.openNone}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {open.map((dispute) => (
            <li key={dispute.id} className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-4 md:flex-row">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="text-xs text-muted">{d.openedAt(formatDate(dispute.createdAt))}</span>
                <DisputeFacts dispute={dispute} />
                <a
                  href={`https://wa.me/${dispute.order.shop.whatsapp.replace(/^\+/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start text-sm font-semibold"
                >
                  {d.call}
                </a>
              </div>
              <div className="flex flex-col gap-2 md:w-[320px]">
                <AdminForm
                  action={resolveDisputeAction}
                  fields={{ disputeId: dispute.id, outcome: "affiliate" }}
                  label={d.forAffiliate}
                  variant="primary"
                  confirm={d.forAffiliateConfirm}
                  reason
                  reasonLabel={d.note}
                  reasonPlaceholder={d.notePlaceholder}
                />
                <AdminForm
                  action={resolveDisputeAction}
                  fields={{ disputeId: dispute.id, outcome: "shop" }}
                  label={d.forShop}
                  variant="danger-outline"
                  confirm={d.forShopConfirm}
                  reason
                  reasonLabel={d.note}
                  reasonPlaceholder={d.notePlaceholder}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="closed-title" className="flex flex-col gap-3">
        <h2 id="closed-title" className="m-0 text-[19px] font-extrabold">
          {d.closedTitle}
        </h2>
        {closed.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{t.admin.common.empty}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {closed.map((dispute) => (
              <li key={dispute.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-line bg-surface p-3.5 text-sm">
                <strong className="font-mono">{dispute.order.number}</strong>
                <Pill tone={dispute.status === "RESOLVED_AFFILIATE" ? "green" : "muted"}>{d.outcome[dispute.status]}</Pill>
                <span className="min-w-0 flex-1 text-text-2">{dispute.resolution}</span>
                {dispute.resolvedAt ? (
                  <span className="text-xs text-muted">{d.resolvedAt(formatDate(dispute.resolvedAt))}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
