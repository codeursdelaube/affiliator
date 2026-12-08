import type { Metadata } from "next";
import { FilterPills } from "@/components/ui/FilterPills";
import { formatDate, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { formatPhone } from "@/lib/phone";
import { requireRole } from "@/server/auth";
import { getAdminUsers, parseUserFilter, USER_FILTERS, type UserFilter } from "@/server/admin/queries";
import { profileStatusAction } from "../actions";
import { AdminForm } from "../AdminForm";
import { AdminSearch, PageTitle, Pill, queryString } from "../AdminUi";

export const metadata: Metadata = { title: "Utilisateurs" };

const u = t.admin.users;

/** Comptes : rôles, statut, gains ; suspendre, bannir ou réactiver (jamais un admin). */
export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/utilisateurs">) {
  const admin = await requireRole("ADMIN");
  const sp = await searchParams;
  const filter = parseUserFilter(sp.filtre);
  const q = queryString(sp, "q");
  const users = await getAdminUsers(filter, q);
  const href = (f: UserFilter) => {
    const params = new URLSearchParams();
    if (f !== "tous") params.set("filtre", f);
    if (q) params.set("q", q);
    const str = params.toString();
    return str ? `/admin/utilisateurs?${str}` : "/admin/utilisateurs";
  };

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title={u.title} />
      <AdminSearch
        action="/admin/utilisateurs"
        q={q}
        placeholder={u.searchPlaceholder}
        hidden={filter !== "tous" ? { filtre: filter } : {}}
      />
      <FilterPills
        label={u.title}
        items={USER_FILTERS.map((f) => ({ href: href(f), label: u.filters[f], active: f === filter }))}
      />
      {users.length === 0 ? (
        <p className="m-0 text-sm text-text-2">{t.admin.common.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {users.map((user) => {
            const isAdmin = user.roles.includes("ADMIN");
            return (
              <li
                key={user.id}
                className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 md:flex-row md:items-start"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[17px]">{user.fullName || "—"}</strong>
                    {user.roles.map((r) => (
                      <Pill key={r} tone={r === "ADMIN" ? "green" : "soft"}>
                        {u.roles[r]}
                      </Pill>
                    ))}
                    {user.status !== "ACTIVE" ? <Pill tone="danger">{u.status[user.status]}</Pill> : null}
                  </div>
                  <span className="text-sm break-all text-text-2">
                    {[user.phone ? formatPhone(user.phone) : null, user.email, user.city].filter(Boolean).join(" · ")}
                  </span>
                  <span className="text-xs text-muted">
                    {[
                      user.promoCode,
                      user.shop?.name,
                      user.roles.includes("AFFILIATE") ? u.sales(user.sales) : null,
                      user.roles.includes("AFFILIATE") ? `${u.available} ${formatFcfa(user.available)}` : null,
                      formatDate(user.createdAt),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                <div className="flex flex-col gap-2 md:w-[300px]">
                  {isAdmin || user.id === admin.id ? (
                    <span className="text-xs text-muted">{u.protected}</span>
                  ) : user.status === "ACTIVE" ? (
                    <>
                      <AdminForm
                        action={profileStatusAction}
                        fields={{ profileId: user.id, status: "SUSPENDED" }}
                        label={u.suspend}
                        variant="danger-outline"
                        confirm={u.suspendConfirm}
                        reason
                        reasonPlaceholder={t.admin.common.reasonPlaceholder}
                      />
                      <AdminForm
                        action={profileStatusAction}
                        fields={{ profileId: user.id, status: "BANNED" }}
                        label={u.ban}
                        variant="ghost"
                        confirm={u.banConfirm}
                        reason
                        reasonPlaceholder={t.admin.common.reasonPlaceholder}
                      />
                    </>
                  ) : (
                    <AdminForm
                      action={profileStatusAction}
                      fields={{ profileId: user.id, status: "ACTIVE", reason: "" }}
                      label={u.reactivate}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
