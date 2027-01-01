import { isNewYearDay, newYearDedupeKey, newYearMessage } from "@/lib/notifications";
import { getCurrentProfile } from "@/server/auth";
import { createAndSendNotification, getUserNotifications } from "@/server/notifications/service";
import { NotificationsBellClient } from "./NotificationsBellClient";

/** Cloche in-app chargée côté serveur sous <Suspense>. */
export async function NotificationsBell() {
  const profile = await getCurrentProfile();
  if (!profile) return null;

  // Garantit que la notification de bonne année apparaît le 1er janvier dès l'ouverture (une seule fois/an).
  const now = new Date();
  if (isNewYearDay(now)) {
    const year = now.getUTCFullYear();
    const msg = newYearMessage(year);
    const href = profile.roles.includes("SHOP")
      ? "/boutique"
      : profile.roles.includes("AFFILIATE")
        ? "/affilie"
        : "/";
    await createAndSendNotification({
      profileId: profile.id,
      kind: "tip",
      title: msg.title,
      body: msg.body,
      href,
      dedupeKey: newYearDedupeKey(profile.id, year),
    }).catch(() => undefined);
  }

  const { items, unreadCount } = await getUserNotifications(profile.id, 12);
  return (
    <NotificationsBellClient
      initialUnread={unreadCount}
      items={items.map((i) => ({
        ...i,
        readAt: i.readAt ? i.readAt.toISOString() : null,
        createdAt: i.createdAt.toISOString(),
      }))}
    />
  );
}
