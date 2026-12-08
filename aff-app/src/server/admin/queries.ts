import "server-only";
import { subDays } from "date-fns";
import type { LedgerAccountKind, Prisma, Role } from "@/generated/prisma/client";
import { FRAUD_RULES, ledgerHealth, suspiciousCancelRate } from "@/lib/admin-rules";
import { getCurrentProfile } from "@/server/auth";
import { db } from "@/server/db";

/** Lectures de l'espace admin. Chaque page appelle d'abord requireRole("ADMIN"). */

const PAGE_SIZE = 50;

// ---------------------------------------------------------------------------
// Menu : pastilles « à vérifier » / litiges
// ---------------------------------------------------------------------------

export type AdminBadges = Record<string, { text: string; tone: "gold" | "danger" }>;

/** Pastilles du menu admin. Vide pour tout autre utilisateur (aucune donnée exposée). */
export async function getAdminBadges(): Promise<AdminBadges> {
  const profile = await getCurrentProfile();
  if (!profile || profile.status !== "ACTIVE" || !profile.roles.includes("ADMIN")) return {};
  const [toVerify, disputes, reports, messages, payouts] = await Promise.all([
    db.shop.count({ where: { verified: false, status: "ACTIVE" } }),
    db.dispute.count({ where: { status: "OPEN" } }),
    db.report.count({ where: { status: "OPEN" } }),
    db.contactMessage.count({ where: { status: "OPEN" } }),
    db.payout.count({ where: { status: "AWAITING_REVIEW" } }),
  ]);
  const badges: AdminBadges = {};
  if (toVerify) badges["/admin/boutiques"] = { text: `${toVerify} à vérifier`, tone: "gold" };
  if (reports) badges["/admin/moderation"] = { text: String(reports), tone: "gold" };
  if (disputes) badges["/admin/litiges"] = { text: String(disputes), tone: "danger" };
  if (payouts) badges["/admin/retraits"] = { text: `${payouts} à valider`, tone: "gold" };
  if (messages) badges["/admin/messages"] = { text: String(messages), tone: "gold" };
  return badges;
}

// ---------------------------------------------------------------------------
// Vue d'ensemble et anti-fraude
// ---------------------------------------------------------------------------

export async function getOverview(now = new Date()) {
  const since = subDays(now, 30);
  const [profiles, affiliates, shops, toVerify, products, orders30, validated, openDisputes, openReports] =
    await Promise.all([
      db.profile.count(),
      db.profile.count({ where: { roles: { has: "AFFILIATE" } } }),
      db.shop.count(),
      db.shop.count({ where: { verified: false, status: "ACTIVE" } }),
      db.product.count({ where: { visible: true, blockedAt: null } }),
      db.order.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      db.commission.aggregate({
        where: { status: "AVAILABLE", order: { updatedAt: { gte: since } } },
        _sum: { affiliateAmount: true, platformFee: true },
        _count: { _all: true },
      }),
      db.dispute.count({ where: { status: "OPEN" } }),
      db.report.count({ where: { status: "OPEN" } }),
    ]);
  const byStatus = Object.fromEntries(orders30.map((o) => [o.status, o._count._all])) as Record<string, number>;
  const totalOrders = orders30.reduce((n, o) => n + o._count._all, 0);
  return {
    profiles,
    affiliates,
    shops,
    toVerify,
    products,
    orders: { total: totalOrders, byStatus },
    validated: {
      count: validated._count._all,
      affiliate: validated._sum.affiliateAmount ?? 0,
      platform: validated._sum.platformFee ?? 0,
    },
    openDisputes,
    openReports,
  };
}

export type FraudSignal =
  | { kind: "clicks"; profileId: string; name: string; clicks: number; orders: number }
  | { kind: "phone"; phone: string; orders: number; shops: number }
  | { kind: "self"; profileId: string; name: string; orders: number }
  | { kind: "cancel"; shopId: string; name: string; confirmed: number; cancelled: number };

/** Signaux à vérifier à la main (jamais de sanction automatique). */
export async function getFraudSignals(now = new Date()): Promise<FraudSignal[]> {
  const since = subDays(now, FRAUD_RULES.windowDays);
  const signals: FraudSignal[] = [];

  // 1. Beaucoup de clics humains, aucune commande.
  const clicky = await db.$queryRaw<{ affiliateId: string; clicks: bigint }[]>`
    SELECT l."affiliateId", COUNT(*)::bigint AS clicks
    FROM "Click" c JOIN "AffiliateLink" l ON l.id = c."linkId"
    WHERE c."createdAt" >= ${since} AND c."isBot" = false
    GROUP BY l."affiliateId"
    HAVING COUNT(*) >= ${FRAUD_RULES.clicksWithoutOrders}
    ORDER BY clicks DESC LIMIT 20`;
  for (const row of clicky) {
    const orders = await db.order.count({
      where: { createdAt: { gte: since }, commission: { affiliateId: row.affiliateId } },
    });
    if (orders > 0) continue;
    const p = await db.profile.findUnique({ where: { id: row.affiliateId }, select: { fullName: true } });
    signals.push({ kind: "clicks", profileId: row.affiliateId, name: p?.fullName ?? "—", clicks: Number(row.clicks), orders });
  }

  // 2. Même numéro client, beaucoup de commandes.
  const phones = await db.order.groupBy({
    by: ["customerPhone"],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
    having: { customerPhone: { _count: { gte: FRAUD_RULES.ordersPerPhone } } },
    orderBy: { _count: { customerPhone: "desc" } },
    take: 20,
  });
  for (const p of phones) {
    const shops = await db.order.groupBy({
      by: ["shopId"],
      where: { createdAt: { gte: since }, customerPhone: p.customerPhone },
    });
    signals.push({ kind: "phone", phone: p.customerPhone, orders: p._count._all, shops: shops.length });
  }

  // 3. Tentatives d'auto-achat : un affilié commande avec son propre numéro.
  const self = await db.$queryRaw<{ id: string; fullName: string; orders: bigint }[]>`
    SELECT p.id, p."fullName", COUNT(o.id)::bigint AS orders
    FROM "Order" o JOIN "Profile" p ON p.phone = o."customerPhone"
    WHERE o."createdAt" >= ${since} AND 'AFFILIATE' = ANY(p.roles::text[])
    GROUP BY p.id, p."fullName"
    ORDER BY orders DESC LIMIT 20`;
  for (const s of self) signals.push({ kind: "self", profileId: s.id, name: s.fullName, orders: Number(s.orders) });

  // 4. Boutiques qui annulent beaucoup après avoir confirmé (commissions rendues).
  const since30 = subDays(now, 30);
  const confirmed = await db.order.groupBy({
    by: ["shopId"],
    where: { confirmedAt: { gte: since30 } },
    _count: { _all: true },
  });
  for (const c of confirmed) {
    if (c._count._all < FRAUD_RULES.cancelMinOrders) continue;
    const cancelled = await db.order.count({
      where: { shopId: c.shopId, confirmedAt: { gte: since30 }, cancelledAt: { not: null } },
    });
    if (!suspiciousCancelRate(c._count._all, cancelled)) continue;
    const shop = await db.shop.findUnique({ where: { id: c.shopId }, select: { name: true } });
    signals.push({ kind: "cancel", shopId: c.shopId, name: shop?.name ?? "—", confirmed: c._count._all, cancelled });
  }
  return signals;
}

// ---------------------------------------------------------------------------
// Boutiques
// ---------------------------------------------------------------------------

export const SHOP_FILTERS = ["toutes", "a-verifier", "verifiees", "suspendues"] as const;
export type ShopFilter = (typeof SHOP_FILTERS)[number];

export function parseShopFilter(v: unknown): ShopFilter {
  return SHOP_FILTERS.includes(v as ShopFilter) ? (v as ShopFilter) : "toutes";
}

export async function getAdminShops(filter: ShopFilter, q: string) {
  const where: Prisma.ShopWhereInput = {
    ...(filter === "a-verifier" ? { verified: false, status: "ACTIVE" } : {}),
    ...(filter === "verifiees" ? { verified: true } : {}),
    ...(filter === "suspendues" ? { status: { not: "ACTIVE" } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
            { city: { contains: q, mode: "insensitive" } },
            { owner: { fullName: { contains: q, mode: "insensitive" } } },
            { owner: { phone: { contains: q.replace(/\s/g, "") } } },
          ],
        }
      : {}),
  };
  const shops = await db.shop.findMany({
    where,
    orderBy: [{ verified: "asc" }, { createdAt: "desc" }],
    take: PAGE_SIZE,
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      whatsapp: true,
      verified: true,
      status: true,
      createdAt: true,
      owner: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          status: true,
          ledgerAccounts: { where: { kind: "SHOP_AVAILABLE" }, select: { balance: true } },
        },
      },
      _count: { select: { products: true, orders: true } },
    },
  });
  return shops.map(({ owner, ...s }) => ({
    ...s,
    owner: { id: owner.id, fullName: owner.fullName, phone: owner.phone, status: owner.status },
    balance: owner.ledgerAccounts[0]?.balance ?? 0,
  }));
}

// ---------------------------------------------------------------------------
// Utilisateurs
// ---------------------------------------------------------------------------

export const USER_FILTERS = ["tous", "affilies", "boutiques", "suspendus"] as const;
export type UserFilter = (typeof USER_FILTERS)[number];

export function parseUserFilter(v: unknown): UserFilter {
  return USER_FILTERS.includes(v as UserFilter) ? (v as UserFilter) : "tous";
}

export async function getAdminUsers(filter: UserFilter, q: string) {
  const role: Role | null = filter === "affilies" ? "AFFILIATE" : filter === "boutiques" ? "SHOP" : null;
  const where: Prisma.ProfileWhereInput = {
    ...(role ? { roles: { has: role } } : {}),
    ...(filter === "suspendus" ? { status: { not: "ACTIVE" } } : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { promoCode: { contains: q.toUpperCase() } },
            { phone: { contains: q.replace(/\s/g, "") } },
          ],
        }
      : {}),
  };
  const users = await db.profile.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
      city: true,
      roles: true,
      status: true,
      promoCode: true,
      createdAt: true,
      shop: { select: { name: true, slug: true } },
      ledgerAccounts: { where: { kind: "AFFILIATE_AVAILABLE" }, select: { balance: true } },
      _count: { select: { commissions: { where: { status: { in: ["LOCKED", "MATURING", "AVAILABLE", "FROZEN"] } } } } },
    },
  });
  return users.map(({ ledgerAccounts, _count, ...u }) => ({
    ...u,
    available: ledgerAccounts[0]?.balance ?? 0,
    sales: _count.commissions,
  }));
}

// ---------------------------------------------------------------------------
// Modération
// ---------------------------------------------------------------------------

export async function getModeration() {
  const [reports, blocked, recent] = await Promise.all([
    db.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      select: {
        id: true,
        reason: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            title: true,
            price: true,
            blockedAt: true,
            images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
            shop: { select: { name: true, slug: true } },
          },
        },
      },
    }),
    db.product.findMany({
      where: { blockedAt: { not: null } },
      orderBy: { blockedAt: "desc" },
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        price: true,
        blockedAt: true,
        blockReason: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        shop: { select: { name: true, slug: true } },
      },
    }),
    db.product.findMany({
      where: { blockedAt: null, visible: true },
      orderBy: { createdAt: "desc" },
      take: 24,
      select: {
        id: true,
        title: true,
        price: true,
        category: true,
        createdAt: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        shop: { select: { name: true, slug: true } },
      },
    }),
  ]);
  return { reports, blocked, recent };
}

// ---------------------------------------------------------------------------
// Litiges
// ---------------------------------------------------------------------------

const disputeSelect = {
  id: true,
  reason: true,
  status: true,
  resolution: true,
  resolvedAt: true,
  createdAt: true,
  order: {
    select: {
      id: true,
      number: true,
      status: true,
      quantity: true,
      unitPrice: true,
      customerName: true,
      customerPhone: true,
      confirmedAt: true,
      deliveredAt: true,
      receivedAt: true,
      product: { select: { title: true } },
      shop: { select: { name: true, slug: true, whatsapp: true } },
      commission: {
        select: {
          status: true,
          affiliateAmount: true,
          platformFee: true,
          affiliate: { select: { fullName: true, phone: true } },
        },
      },
    },
  },
} satisfies Prisma.DisputeSelect;

export async function getDisputes() {
  const [open, closed] = await Promise.all([
    db.dispute.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, select: disputeSelect }),
    db.dispute.findMany({
      where: { status: { not: "OPEN" } },
      orderBy: { resolvedAt: "desc" },
      take: 20,
      select: disputeSelect,
    }),
  ]);
  return { open, closed };
}

// ---------------------------------------------------------------------------
// Finances
// ---------------------------------------------------------------------------

export async function getLedgerHealth() {
  const [sum, accounts, lineSums] = await Promise.all([
    db.ledgerLine.aggregate({ _sum: { amount: true } }),
    db.ledgerAccount.findMany({ select: { id: true, balance: true } }),
    db.ledgerLine.groupBy({ by: ["accountId"], _sum: { amount: true } }),
  ]);
  return ledgerHealth({
    sum: sum._sum.amount ?? 0,
    accounts,
    lineSums: lineSums.map((l) => ({ accountId: l.accountId, sum: l._sum.amount ?? 0 })),
  });
}

async function balanceOf(kind: LedgerAccountKind) {
  const r = await db.ledgerAccount.aggregate({ where: { kind }, _sum: { balance: true } });
  return r._sum.balance ?? 0;
}

export async function getFinances() {
  const [health, topups, validated, revenue, payouts, shopMoney, affiliateMoney] = await Promise.all([
    getLedgerHealth(),
    db.payment.aggregate({ where: { status: "SUCCEEDED" }, _sum: { amount: true }, _count: { _all: true } }),
    db.commission.aggregate({ where: { status: "AVAILABLE" }, _sum: { affiliateAmount: true }, _count: { _all: true } }),
    balanceOf("PLATFORM_REVENUE"),
    db.payout.aggregate({ where: { status: "SUCCEEDED" }, _sum: { amount: true }, _count: { _all: true } }),
    Promise.all([balanceOf("SHOP_AVAILABLE"), balanceOf("SHOP_LOCKED")]),
    Promise.all([balanceOf("AFFILIATE_AVAILABLE"), balanceOf("AFFILIATE_PAYOUT_PENDING")]),
  ]);
  return {
    health,
    topups: { amount: topups._sum.amount ?? 0, count: topups._count._all },
    validated: { amount: validated._sum.affiliateAmount ?? 0, count: validated._count._all },
    revenue,
    payouts: { amount: payouts._sum.amount ?? 0, count: payouts._count._all },
    held: { shopAvailable: shopMoney[0], shopLocked: shopMoney[1], affiliateAvailable: affiliateMoney[0], payoutPending: affiliateMoney[1] },
  };
}

export async function getRecentPayouts(take = 20) {
  return db.payout.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      amount: true,
      phone: true,
      method: true,
      status: true,
      providerRef: true,
      failureReason: true,
      createdAt: true,
      profile: { select: { fullName: true } },
    },
  });
}

export async function getRecentLedgerLines(take = 30) {
  const lines = await db.ledgerLine.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      amount: true,
      createdAt: true,
      transaction: { select: { type: true, orderId: true, memo: true } },
      account: { select: { kind: true, profile: { select: { fullName: true, shop: { select: { name: true } } } } } },
    },
  });
  const orderIds = [...new Set(lines.map((l) => l.transaction.orderId).filter((v): v is string => !!v))];
  const orders = orderIds.length
    ? await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, number: true } })
    : [];
  const numbers = new Map(orders.map((o) => [o.id, o.number]));
  return lines.map((l) => ({
    id: l.id,
    amount: l.amount,
    createdAt: l.createdAt,
    type: l.transaction.type,
    orderNumber: l.transaction.orderId ? (numbers.get(l.transaction.orderId) ?? null) : null,
    memo: l.transaction.memo,
    kind: l.account.kind,
    owner: l.account.profile?.shop?.name ?? l.account.profile?.fullName ?? null,
  }));
}

/** Toutes les lignes du grand livre d'une période, pour l'export CSV (plafonné). */
export async function getLedgerExport(from: Date, to: Date, max = 20_000) {
  return db.ledgerLine.findMany({
    where: { createdAt: { gte: from, lt: to } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: max,
    select: {
      amount: true,
      createdAt: true,
      transaction: { select: { id: true, type: true, idempotencyKey: true, orderId: true, paymentId: true, payoutId: true, memo: true } },
      account: { select: { kind: true, profileId: true, profile: { select: { fullName: true } } } },
    },
  });
}

// ---------------------------------------------------------------------------
// Messages de contact
// ---------------------------------------------------------------------------

export async function getContactMessages() {
  const [open, done] = await Promise.all([
    db.contactMessage.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, take: PAGE_SIZE }),
    db.contactMessage.findMany({ where: { status: "DONE" }, orderBy: { handledAt: "desc" }, take: 20 }),
  ]);
  return { open, done };
}

// ---------------------------------------------------------------------------
// Journal d'audit
// ---------------------------------------------------------------------------

export async function getAuditLog(take = 100) {
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take });
  const actorIds = [...new Set(rows.map((r) => r.actorId))];
  const actors = actorIds.length
    ? await db.profile.findMany({ where: { id: { in: actorIds } }, select: { id: true, fullName: true } })
    : [];
  const names = new Map(actors.map((a) => [a.id, a.fullName]));
  return rows.map((r) => ({ ...r, actorName: names.get(r.actorId) ?? "—" }));
}

