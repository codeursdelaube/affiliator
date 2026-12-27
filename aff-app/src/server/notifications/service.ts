import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { BroadcastAudience } from "@/lib/notifications";
import { db } from "@/server/db";
import { sendPushToProfile } from "./push";

export type NotifyInput = {
  profileId: string;
  kind: "reminder" | "tip" | "order" | "money" | "broadcast";
  title: string;
  body: string;
  href: string;
  /** Si fourni, empêche de créer/envoyer deux fois la même notification. */
  dedupeKey?: string;
};

/**
 * Crée la notification in-app (idempotente via `dedupeKey`) puis tente l'envoi Web Push.
 * Retourne `{ created, pushed }`.
 */
export async function createAndSendNotification(input: NotifyInput): Promise<{ created: boolean; pushed: number }> {
  let id: string;
  try {
    const created = await db.notification.create({
      data: {
        profileId: input.profileId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        href: input.href,
        dedupeKey: input.dedupeKey,
      },
      select: { id: true },
    });
    id = created.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { created: false, pushed: 0 };
    }
    throw error;
  }

  const pushed = await sendPushToProfile(input.profileId, {
    title: input.title,
    body: input.body,
    href: input.href,
  });
  if (pushed > 0) {
    await db.notification.update({ where: { id }, data: { pushedAt: new Date() } }).catch(() => undefined);
  }
  return { created: true, pushed };
}

/** Résout les identifiants `Profile.id` correspondant à une audience cible. */
export async function resolveAudienceProfileIds(audience: BroadcastAudience): Promise<string[]> {
  if (audience === "all") {
    const rows = await db.profile.findMany({ where: { status: "ACTIVE" }, select: { id: true }, take: 5000 });
    return rows.map((r) => r.id);
  }
  if (audience === "affiliates_all") {
    const rows = await db.profile.findMany({
      where: { status: "ACTIVE", roles: { has: "AFFILIATE" } },
      select: { id: true },
      take: 5000,
    });
    return rows.map((r) => r.id);
  }
  if (audience === "shops_all") {
    const rows = await db.shop.findMany({
      where: { status: "ACTIVE", owner: { status: "ACTIVE" } },
      select: { ownerId: true },
      take: 5000,
    });
    return rows.map((r) => r.ownerId);
  }
  if (audience === "shops_no_products") {
    const rows = await db.shop.findMany({
      where: { status: "ACTIVE", owner: { status: "ACTIVE" }, products: { none: {} } },
      select: { ownerId: true },
      take: 5000,
    });
    return rows.map((r) => r.ownerId);
  }
  if (audience === "shops_no_program") {
    const rows = await db.shop.findMany({
      where: {
        status: "ACTIVE",
        owner: { status: "ACTIVE" },
        OR: [{ program: null }, { program: { is: { active: false } } }],
      },
      select: { ownerId: true },
      take: 5000,
    });
    return rows.map((r) => r.ownerId);
  }
  // shops_zero_balance
  const rows = await db.shop.findMany({
    where: {
      status: "ACTIVE",
      owner: {
        status: "ACTIVE",
        ledgerAccounts: { none: { kind: "SHOP_AVAILABLE", balance: { gt: 0 } } },
      },
    },
    select: { ownerId: true },
    take: 5000,
  });
  return rows.map((r) => r.ownerId);
}

/** Envoi groupé depuis /admin/notifications (avec retour du nombre de destinataires et de push livrés). */
export async function broadcastNotifications(input: {
  audience: BroadcastAudience;
  title: string;
  body: string;
  href: string;
}): Promise<{ recipients: number; pushed: number }> {
  const profileIds = await resolveAudienceProfileIds(input.audience);
  let pushed = 0;
  for (const profileId of profileIds) {
    const res = await createAndSendNotification({
      profileId,
      kind: "broadcast",
      title: input.title,
      body: input.body,
      href: input.href,
    });
    pushed += res.pushed;
  }
  return { recipients: profileIds.length, pushed };
}

/** Lecture des dernières notifications pour la cloche in-app. */
export async function getUserNotifications(profileId: string, take = 12) {
  const [items, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { profileId },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, kind: true, title: true, body: true, href: true, readAt: true, createdAt: true },
    }),
    db.notification.count({ where: { profileId, readAt: null } }),
  ]);
  return { items, unreadCount };
}

export async function markAllNotificationsRead(profileId: string): Promise<void> {
  await db.notification.updateMany({ where: { profileId, readAt: null }, data: { readAt: new Date() } });
}
