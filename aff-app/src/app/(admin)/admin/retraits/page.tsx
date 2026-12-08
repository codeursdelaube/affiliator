import type { Metadata } from "next";
import { formatDate, formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { formatPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getPayoutsToReview } from "@/server/admin/payouts";
import { reviewPayoutAction } from "../actions";
import { AdminForm } from "../AdminForm";
import { PageTitle, Pill } from "../AdminUi";

export const metadata: Metadata = { title: "Retraits à valider" };

const r = t.admin.payouts;

const wa = (phone: string) => `https://wa.me/${phone.replace(/^\+/, "")}`;

/** Premiers retraits vers un numéro non vérifié : l'admin confirme le titulaire, puis valide ou refuse. */
export default async function AdminPayoutsPage() {
  await requireRole("ADMIN");
  const payouts = await getPayoutsToReview();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle title={r.title} intro={r.intro} />
      {payouts.length === 0 ? (
        <p className="m-0 text-sm text-text-2">{r.none}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {payouts.map((p) => {
            const differs = !!p.profile.phone && p.profile.phone !== p.phone;
            return (
              <li key={p.id} className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-4 md:flex-row">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[17px]">{p.profile.fullName}</strong>
                    <strong className="text-[17px] text-gold-text">{formatFcfa(p.amount)}</strong>
                    <Pill tone="muted">{p.method}</Pill>
                  </div>
                  <span>
                    {r.payoutPhone} : <strong>{formatPhone(p.phone)}</strong>
                  </span>
                  <span className="text-text-2">
                    {r.profilePhone} : {p.profile.phone ? formatPhone(p.profile.phone) : "—"}
                  </span>
                  {differs ? <span className="font-semibold text-danger">{r.differs}</span> : null}
                  <span className="text-xs text-muted">
                    {[
                      r.requestedAt(formatDateTime(p.createdAt)),
                      r.memberSince(formatDate(p.profile.createdAt)),
                      p.profile.payoutPhoneChangedAt ? r.changedAt(formatDate(p.profile.payoutPhoneChangedAt)) : null,
                      r.sales(p.profile._count.commissions),
                      p.profile.city,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <a href={wa(p.phone)} target="_blank" rel="noopener noreferrer" className="font-semibold">
                      {r.writePayout}
                    </a>
                    {differs && p.profile.phone ? (
                      <a href={wa(p.profile.phone)} target="_blank" rel="noopener noreferrer" className="font-semibold">
                        {r.writeProfile}
                      </a>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-col gap-2 md:w-[280px]">
                  <AdminForm
                    action={reviewPayoutAction}
                    fields={{ payoutId: p.id, decision: "approve", reason: "" }}
                    label={r.approve}
                    variant="primary"
                    confirm={r.approveConfirm}
                  />
                  <AdminForm
                    action={reviewPayoutAction}
                    fields={{ payoutId: p.id, decision: "reject" }}
                    label={r.reject}
                    variant="danger-outline"
                    confirm={r.rejectConfirm}
                    reason
                    reasonPlaceholder={t.admin.common.reasonPlaceholder}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
