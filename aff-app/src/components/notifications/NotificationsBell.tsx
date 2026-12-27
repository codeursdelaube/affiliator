import { getCurrentProfile } from "@/server/auth";
import { getUserNotifications } from "@/server/notifications/service";
import { NotificationsBellClient } from "./NotificationsBellClient";

/** Cloche in-app chargée côté serveur sous <Suspense>. */
export async function NotificationsBell() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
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
