import "server-only";
import type { AccountStatus, Prisma } from "@/generated/prisma/client";
import { canModerateProfile, changedSettings, type SettingsInput } from "@/lib/admin-rules";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { audit } from "./audit";
import { AdminError } from "./disputes";

/**
 * Actions de l'admin. Chacune : transition contrôlée + ligne au journal d'audit, dans la même transaction.
 * Renvoient le slug de la boutique concernée quand la vitrine en cache doit être invalidée.
 */

export async function setShopVerified(adminId: string, shopId: string, verified: boolean): Promise<string> {
  return db.$transaction(async (tx) => {
    const shop = await tx.shop.update({ where: { id: shopId }, data: { verified }, select: { slug: true, name: true } });
    await audit(adminId, verified ? "shop.verify" : "shop.unverify", `shop:${shop.slug}`, { name: shop.name }, tx);
    return shop.slug;
  });
}

/** Suspendre une boutique : vitrine, produits et liens disparaissent ; les commandes en cours restent traitables. */
export async function setShopStatus(
  adminId: string,
  shopId: string,
  status: AccountStatus,
  reason: string | null,
): Promise<string> {
  return db.$transaction(async (tx) => {
    const shop = await tx.shop.update({ where: { id: shopId }, data: { status }, select: { slug: true, name: true } });
    await audit(adminId, `shop.status.${status.toLowerCase()}`, `shop:${shop.slug}`, { name: shop.name, reason }, tx);
    return shop.slug;
  });
}

/**
 * Suspendre / bannir / réactiver un compte. Un compte non actif ne peut plus se connecter
 * (requireSession), ni être attribué une vente (eligibleAffiliate), ni retirer.
 */
export async function setProfileStatus(
  adminId: string,
  profileId: string,
  status: AccountStatus,
  reason: string | null,
): Promise<string | null> {
  return db.$transaction(async (tx) => {
    const target = await tx.profile.findUnique({
      where: { id: profileId },
      select: { id: true, roles: true, fullName: true, shop: { select: { slug: true } } },
    });
    if (!target) throw new AdminError("not_found");
    if (!canModerateProfile(adminId, target)) throw new AdminError("forbidden");
    await tx.profile.update({ where: { id: profileId }, data: { status } });
    await audit(adminId, `profile.status.${status.toLowerCase()}`, `profile:${profileId}`, { name: target.fullName, reason }, tx);
    return target.shop?.slug ?? null;
  });
}

/** Retirer un produit (modération) : invisible partout ; les signalements ouverts sont clos « traités ». */
export async function blockProduct(adminId: string, productId: string, reason: string): Promise<string> {
  return db.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id: productId },
      data: { blockedAt: new Date(), blockReason: reason },
      select: { title: true, shop: { select: { slug: true } } },
    });
    await tx.report.updateMany({ where: { productId, status: "OPEN" }, data: { status: "ACTIONED" } });
    await audit(adminId, "product.block", `product:${productId}`, { title: product.title, reason }, tx);
    return product.shop.slug;
  });
}

export async function unblockProduct(adminId: string, productId: string): Promise<string> {
  return db.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id: productId },
      data: { blockedAt: null, blockReason: null },
      select: { title: true, shop: { select: { slug: true } } },
    });
    await audit(adminId, "product.unblock", `product:${productId}`, { title: product.title }, tx);
    return product.shop.slug;
  });
}

export async function dismissReport(adminId: string, reportId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const moved = await tx.report.updateMany({ where: { id: reportId, status: "OPEN" }, data: { status: "DISMISSED" } });
    if (moved.count !== 1) throw new AdminError("conflict");
    await audit(adminId, "report.dismiss", `report:${reportId}`, undefined, tx);
  });
}

/** Enregistre les paramètres modifiés (et seulement eux) ; renvoie le nombre de changements. */
export async function updateSettings(adminId: string, input: SettingsInput): Promise<number> {
  const current = await getSettings();
  const changes = changedSettings(current, input);
  if (changes.length === 0) return 0;
  await db.$transaction(async (tx) => {
    for (const c of changes) {
      const value = c.to as Prisma.InputJsonValue;
      await tx.setting.upsert({ where: { key: c.key }, create: { key: c.key, value }, update: { value } });
    }
    await audit(adminId, "settings.update", "settings", { changes } as unknown as Prisma.InputJsonValue, tx);
  });
  return changes.length;
}

/** Signalement d'un produit par un visiteur (page produit), sans compte. */
export async function createReport(productId: string, reason: string): Promise<boolean> {
  const product = await db.product.findFirst({
    where: { id: productId, visible: true, blockedAt: null },
    select: { id: true },
  });
  if (!product) return false;
  await db.report.create({ data: { productId, reason } });
  return true;
}

/** Message de contact traité (réponse envoyée hors de l'app). */
export async function closeContactMessage(adminId: string, messageId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const moved = await tx.contactMessage.updateMany({
      where: { id: messageId, status: "OPEN" },
      data: { status: "DONE", handledById: adminId, handledAt: new Date() },
    });
    if (moved.count !== 1) throw new AdminError("conflict");
    await audit(adminId, "contact.done", `contact:${messageId}`, undefined, tx);
  });
}
