import "server-only";
import { subHours } from "date-fns";
import {
  AFFILIATE_TIPS,
  isNewYearDay,
  newYearDedupeKey,
  newYearMessage,
  SHOP_TIPS,
  threeDayBucket,
  weekKey,
} from "@/lib/notifications";
import { db } from "@/server/db";
import type { JobReport } from "@/server/orders/jobs";
import { getSettings } from "@/server/settings";
import { createAndSendNotification } from "./service";

/**
 * Rappels intelligents automatiques (appelés par /api/cron/daily).
 * Anti-spam : `dedupeKey` limite chaque type de rappel à 1 envoi par fenêtre (3 jours ou 1 semaine).
 */
export async function runSmartReminders(now = new Date()): Promise<JobReport> {
  const report: JobReport = { processed: 0, failed: 0, shopSlugs: [] };
  const bucket3d = threeDayBucket(now);
  const week = weekKey(now);
  const cutoff24h = subHours(now, 24);
  const settings = await getSettings();

  const trySend = async (input: Parameters<typeof createAndSendNotification>[0]) => {
    try {
      const res = await createAndSendNotification(input);
      if (res.created) report.processed++;
    } catch (err) {
      report.failed++;
      console.error("runSmartReminders", input.dedupeKey, err);
    }
  };

  // 1. Boutiques actives créées depuis ≥ 24 h sans aucun produit.
  const emptyShops = await db.shop.findMany({
    where: {
      status: "ACTIVE",
      owner: { status: "ACTIVE" },
      createdAt: { lte: cutoff24h },
      products: { none: {} },
    },
    select: { ownerId: true, name: true },
    take: 200,
  });
  for (const s of emptyShops) {
    await trySend({
      profileId: s.ownerId,
      kind: "reminder",
      title: "Ajoute ton premier produit",
      body: `Ta boutique ${s.name} est prête. Publie un produit pour permettre aux affiliés de te générer des ventes.`,
      href: "/boutique/produits/nouveau",
      dedupeKey: `shop-no-product:${s.ownerId}:${bucket3d}`,
    });
  }

  // 2. Boutiques avec produits mais sans programme actif.
  const noProgramShops = await db.shop.findMany({
    where: {
      status: "ACTIVE",
      owner: { status: "ACTIVE" },
      products: { some: { visible: true, blockedAt: null } },
      OR: [{ program: null }, { program: { is: { active: false } } }],
    },
    select: { ownerId: true, name: true },
    take: 200,
  });
  for (const s of noProgramShops) {
    await trySend({
      profileId: s.ownerId,
      kind: "reminder",
      title: "Active ton programme d'affiliation",
      body: `Fixe une commission sur ${s.name} pour que tes produits apparaissent dans le catalogue des affiliés.`,
      href: "/boutique/programme",
      dedupeKey: `shop-no-program:${s.ownerId}:${bucket3d}`,
    });
  }

  // 3. Boutiques actives avec programme + produits mais solde disponible à 0.
  const zeroBalanceShops = await db.shop.findMany({
    where: {
      status: "ACTIVE",
      owner: {
        status: "ACTIVE",
        ledgerAccounts: { none: { kind: "SHOP_AVAILABLE", balance: { gt: 0 } } },
      },
      program: { is: { active: true } },
      products: { some: { visible: true, blockedAt: null, inProgram: true } },
    },
    select: { ownerId: true, name: true },
    take: 200,
  });
  for (const s of zeroBalanceShops) {
    await trySend({
      profileId: s.ownerId,
      kind: "money",
      title: "Portefeuille boutique à 0 FCFA",
      body: `Tes produits ${s.name} sont masqués du catalogue affiliés. Recharge ton portefeuille pour relancer les partages.`,
      href: "/boutique/portefeuille",
      dedupeKey: `shop-zero-balance:${s.ownerId}:${bucket3d}`,
    });
  }

  // 4. Boutiques avec des commandes NEW en attente.
  const pendingOrders = await db.order.groupBy({
    by: ["shopId"],
    where: { status: "NEW" },
    _count: { _all: true },
  });
  if (pendingOrders.length > 0) {
    const shops = await db.shop.findMany({
      where: { id: { in: pendingOrders.map((p) => p.shopId) }, status: "ACTIVE" },
      select: { id: true, ownerId: true },
    });
    const byShop = new Map(shops.map((s) => [s.id, s.ownerId]));
    for (const p of pendingOrders) {
      const ownerId = byShop.get(p.shopId);
      if (!ownerId) continue;
      const n = p._count._all;
      await trySend({
        profileId: ownerId,
        kind: "order",
        title: `${n} commande${n > 1 ? "s" : ""} à confirmer`,
        body: "Confirme rapidement tes nouvelles commandes pour sécuriser les ventes et rassurer les affiliés.",
        href: "/boutique/commandes?statut=a-traiter",
        dedupeKey: `shop-new-orders:${ownerId}:${now.toISOString().slice(0, 10)}`,
      });
    }
  }

  // 5. Affiliés ayant atteint le seuil de retrait.
  const readyAffiliates = await db.ledgerAccount.findMany({
    where: {
      kind: "AFFILIATE_AVAILABLE",
      profileId: { not: null },
      balance: { gte: settings.minPayout },
      profile: { status: "ACTIVE", roles: { has: "AFFILIATE" } },
    },
    select: { profileId: true, balance: true },
    take: 200,
  });
  for (const a of readyAffiliates) {
    if (!a.profileId) continue;
    await trySend({
      profileId: a.profileId,
      kind: "money",
      title: "Tes gains sont prêts à retirer",
      body: `Tu as atteint le seuil de retrait (${a.balance.toLocaleString("fr-FR")} FCFA disponibles). Transfère-les vers Mobile Money.`,
      href: "/affilie/portefeuille",
      dedupeKey: `affiliate-payout-ready:${a.profileId}:${bucket3d}`,
    });
  }

  // 6. Vœux de bonne année (1er janvier uniquement, une seule fois par an et par compte).
  if (isNewYearDay(now)) {
    const year = now.getUTCFullYear();
    const msg = newYearMessage(year);
    const activeProfiles = await db.profile.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, roles: true },
      take: 5000,
    });
    for (const p of activeProfiles) {
      const href = p.roles.includes("SHOP") ? "/boutique" : p.roles.includes("AFFILIATE") ? "/affilie" : "/";
      await trySend({
        profileId: p.id,
        kind: "tip",
        title: msg.title,
        body: msg.body,
        href,
        dedupeKey: newYearDedupeKey(p.id, year),
      });
    }
  }

  // 7. Astuce hebdomadaire (lundi uniquement — jour UTC 1) pour boutiques et affiliés.
  if (now.getUTCDay() === 1) {
    const tipIndex = Math.floor(now.getTime() / (7 * 24 * 3600 * 1000));
    const shopTip = SHOP_TIPS[tipIndex % SHOP_TIPS.length];
    const affTip = AFFILIATE_TIPS[tipIndex % AFFILIATE_TIPS.length];

    const [activeShops, activeAffiliates] = await Promise.all([
      db.shop.findMany({
        where: { status: "ACTIVE", owner: { status: "ACTIVE" } },
        select: { ownerId: true },
        take: 500,
      }),
      db.profile.findMany({
        where: { status: "ACTIVE", roles: { has: "AFFILIATE" } },
        select: { id: true },
        take: 500,
      }),
    ]);

    for (const s of activeShops) {
      await trySend({
        profileId: s.ownerId,
        kind: "tip",
        title: shopTip.title,
        body: shopTip.body,
        href: shopTip.href,
        dedupeKey: `shop-tip:${s.ownerId}:${week}`,
      });
    }
    for (const a of activeAffiliates) {
      await trySend({
        profileId: a.id,
        kind: "tip",
        title: affTip.title,
        body: affTip.body,
        href: affTip.href,
        dedupeKey: `affiliate-tip:${a.id}:${week}`,
      });
    }
  }

  return report;
}
