import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { env } from "@/lib/env";
import { db } from "@/server/db";

/**
 * Envoi de notifications Web Push (PWA) via `web-push` + clés VAPID.
 * Si les clés VAPID ne sont pas encore configurées, l'envoi est simplement ignoré
 * (la notification in-app reste enregistrée en base).
 */

export type PushPayload = {
  title: string;
  body: string;
  href: string;
};

let configuredFor: string | null = null;

export function isPushConfigured(): boolean {
  const e = env();
  return Boolean(e.VAPID_PUBLIC_KEY && e.VAPID_PRIVATE_KEY);
}

function ensureConfigured(): boolean {
  const e = env();
  if (!e.VAPID_PUBLIC_KEY || !e.VAPID_PRIVATE_KEY) return false;
  const key = `${e.VAPID_PUBLIC_KEY}:${e.VAPID_SUBJECT}`;
  if (configuredFor !== key) {
    setVapidDetails(e.VAPID_SUBJECT, e.VAPID_PUBLIC_KEY, e.VAPID_PRIVATE_KEY);
    configuredFor = key;
  }
  return true;
}

/** Envoie un push à tous les appareils enregistrés d'un utilisateur. Nettoie les abonnements expirés. */
export async function sendPushToProfile(profileId: string, payload: PushPayload): Promise<number> {
  if (!ensureConfigured()) return 0;
  const subs = await db.pushSubscription.findMany({
    where: { profileId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  if (subs.length === 0) return 0;

  const message = JSON.stringify(payload);
  let sent = 0;
  const expiredIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          message,
          { TTL: 24 * 3600 },
        );
        sent++;
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        // 404 / 410 : abonnement révoqué ou expiré côté navigateur → suppression propre.
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        } else {
          console.error("sendPushToProfile", sub.id, statusCode ?? err);
        }
      }
    }),
  );

  if (expiredIds.length > 0) {
    await db.pushSubscription.deleteMany({ where: { id: { in: expiredIds } } }).catch(() => undefined);
  }
  return sent;
}
