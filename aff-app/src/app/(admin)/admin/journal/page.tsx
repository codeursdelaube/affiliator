import type { Metadata } from "next";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { getAuditLog } from "@/server/admin/queries";
import { PageTitle } from "../AdminUi";

export const metadata: Metadata = { title: "Journal d'audit" };

const a = t.admin.audit;

function details(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  return Object.entries(data as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k} : ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" · ");
}

/** Journal d'audit : chaque action admin, la plus récente en premier (200 dernières). */
export default async function AdminAuditPage() {
  await requireRole("ADMIN");
  const rows = await getAuditLog(200);
  return (
    <div className="flex flex-col gap-5">
      <PageTitle title={a.title} intro={a.intro} />
      {rows.length === 0 ? (
        <p className="m-0 text-sm text-text-2">{a.none}</p>
      ) : (
        <div className="overflow-x-auto rounded-[18px] border border-line bg-surface">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="px-4 py-3 font-semibold">{a.colWhen}</th>
                <th className="px-4 py-3 font-semibold">{a.colWho}</th>
                <th className="px-4 py-3 font-semibold">{a.colWhat}</th>
                <th className="px-4 py-3 font-semibold">{a.colTarget}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-muted">{formatDateTime(r.createdAt)}</td>
                  <td className="px-4 py-2.5 font-semibold">{r.actorName}</td>
                  <td className="px-4 py-2.5 font-mono text-[13px]">{r.action}</td>
                  <td className="px-4 py-2.5">
                    <span className="block font-mono text-xs">{r.target}</span>
                    {details(r.data) ? <span className="text-xs text-text-2">{details(r.data)}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
