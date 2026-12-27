import type { Metadata } from "next";
import { StatCard } from "@/components/ui/StatCard";
import { formatDateTime } from "@/lib/format";
import { requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { isPushConfigured } from "@/server/notifications/push";
import { PageTitle } from "../AdminUi";
import { BroadcastForm } from "./BroadcastForm";

export const metadata: Metadata = { title: "Notifications" };

export default async function AdminNotificationsPage() {
  await requireRole("ADMIN");
  const pushConfigured = isPushConfigured();

  const [emptyShops, noProgramShops, pushSubs, totalSent, recent] = await Promise.all([
    db.shop.count({ where: { status: "ACTIVE", owner: { status: "ACTIVE" }, products: { none: {} } } }),
    db.shop.count({
      where: {
        status: "ACTIVE",
        owner: { status: "ACTIVE" },
        OR: [{ program: null }, { program: { is: { active: false } } }],
      },
    }),
    db.pushSubscription.count(),
    db.notification.count(),
    db.notification.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { profile: { select: { fullName: true } } },
    }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Notifications & rappels" />

      {!pushConfigured ? (
        <p className="m-0 rounded-2xl border border-gold-border bg-gold-tint px-4 py-3 text-sm text-gold-ink">
          Les clés <code>VAPID_PUBLIC_KEY</code> et <code>VAPID_PRIVATE_KEY</code> ne sont pas encore configurées : les
          notifications s&apos;affichent dans la cloche in-app uniquement tant qu&apos;elles sont absentes.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard label="Boutiques sans produit" value={emptyShops} captionTone="gold" />
        <StatCard label="Sans programme actif" value={noProgramShops} />
        <StatCard label="Appareils abonnés push" value={pushSubs} captionTone="green" />
        <StatCard label="Notifications créées" value={totalSent} />
      </div>

      <section aria-labelledby="broadcast-title" className="flex flex-col gap-3">
        <h2 id="broadcast-title" className="m-0 text-[19px] font-extrabold">
          Envoyer un rappel ou une astuce
        </h2>
        <p className="m-0 text-sm text-text-2">
          Les notifications apparaissent dans la cloche de l&apos;application et sont envoyées en push aux appareils
          abonnés. Les rappels automatiques tournent chaque jour dans <code>/api/cron/daily</code>.
        </p>
        <BroadcastForm />
      </section>

      <section aria-labelledby="recent-title" className="flex flex-col gap-3">
        <h2 id="recent-title" className="m-0 text-[19px] font-extrabold">
          Derniers envois
        </h2>
        {recent.length === 0 ? (
          <p className="m-0 text-sm text-muted">Aucune notification envoyée pour l&apos;instant.</p>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-line bg-surface">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Destinataire</th>
                  <th className="px-4 py-3 font-semibold">Message</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((n) => (
                  <tr key={n.id} className="border-t border-line">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-muted">
                      {formatDateTime(n.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">{n.profile.fullName}</td>
                    <td className="px-4 py-2.5">
                      <span className="block font-semibold">{n.title}</span>
                      <span className="text-xs text-muted">{n.body}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                      {n.pushedAt ? (
                        <span className="rounded-full bg-wa-soft px-2.5 py-0.5 font-semibold text-green-dark">
                          Push envoyé
                        </span>
                      ) : (
                        <span className="rounded-full bg-bg px-2.5 py-0.5 font-semibold text-muted">In-app</span>
                      )}
                      {n.readAt ? <span className="ml-1.5 text-muted">· Lu</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
