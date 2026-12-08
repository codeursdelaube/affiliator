/**
 * Prépare la base de PRODUCTION au passage en SasPay LIVE (à lancer une fois, rejouable sans effet).
 *
 * Tout l'argent écrit jusqu'ici vient de la sandbox (recharges de démo, tests) : il est fictif.
 * 1. Commandes encore ouvertes des boutiques de démo : annulées, commissions libérées, litiges clos.
 * 2. Une écriture ADJUSTMENT remet à zéro les comptes de démo et le revenu plateforme fictif
 *    (contrepartie : SASPAY_EXTERNAL). Clé d'idempotence fixe : rejouer ne fait rien.
 * 3. Comptes et boutiques de démo suspendus (vitrines, produits et liens disparaissent).
 * 4. Marqueur `databaseRole = production` : dev, seed et tests d'intégration refusent cette base.
 *
 * npx tsx --conditions=react-server scripts/ops/prepare-live.mts           (aperçu, n'écrit rien)
 * npx tsx --conditions=react-server scripts/ops/prepare-live.mts --confirm (exécute)
 */
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const { db } = await import("../../src/server/db");
const { accountId, postTransaction, MONEY_TX } = await import("../../src/server/ledger");
const { DEMO_ADMIN, DEMO_AFFILIATES, DEMO_SHOPS } = await import("../../src/content/demo");
const { DATABASE_ROLE_KEY, PRODUCTION_ROLE } = await import("../../src/lib/database-role");

const confirm = process.argv.includes("--confirm");
const NOTE = "Nettoyage des données de démo avant le passage en SasPay LIVE";

const demoPhones = [...DEMO_SHOPS.map((s) => s.ownerPhone), ...DEMO_AFFILIATES.map((a) => a.phone)];
const demoProfiles = await db.profile.findMany({ where: { phone: { in: demoPhones } }, select: { id: true, fullName: true } });
const demoIds = demoProfiles.map((p) => p.id);
const demoShops = await db.shop.findMany({ where: { ownerId: { in: demoIds } }, select: { id: true, slug: true } });
const shopIds = demoShops.map((s) => s.id);

const openOrders = await db.order.findMany({
  where: { shopId: { in: shopIds }, status: { in: ["NEW", "CONFIRMED", "DELIVERED", "RECEIVED", "DISPUTED"] } },
  select: { id: true },
});
const orderIds = openOrders.map((o) => o.id);
const accounts = await db.ledgerAccount.findMany({
  where: { balance: { not: 0 }, OR: [{ profileId: { in: demoIds } }, { kind: "PLATFORM_REVENUE", profileId: null }] },
  select: { id: true, kind: true, balance: true, profileId: true },
});
const realMoney = await db.payment.count({ where: { status: "SUCCEEDED", profileId: { notIn: demoIds } } });

console.log(`Comptes de démo : ${demoProfiles.map((p) => p.fullName).join(", ")}`);
console.log(`Boutiques de démo : ${demoShops.map((s) => s.slug).join(", ")}`);
console.log(`Commandes ouvertes à annuler : ${orderIds.length}`);
console.log(`Soldes remis à zéro : ${accounts.map((a) => `${a.kind} ${a.balance}`).join(" · ") || "aucun"}`);
if (realMoney > 0) {
  console.error(`Arrêt : ${realMoney} recharge(s) réussie(s) hors comptes de démo. Vérifier à la main.`);
  process.exit(1);
}
if (!confirm) {
  console.log("\nAperçu seulement. Relancer avec --confirm pour exécuter.");
  await db.$disconnect();
  process.exit(0);
}

const admin = await db.profile.findFirst({ where: { phone: DEMO_ADMIN.phone }, select: { id: true } });
const now = new Date();

await db.$transaction(async (tx) => {
  await tx.dispute.updateMany({
    where: { orderId: { in: orderIds }, status: "OPEN" },
    data: { status: "RESOLVED_SHOP", resolution: NOTE, resolvedAt: now, resolvedById: admin?.id ?? null },
  });
  await tx.commission.updateMany({
    where: { orderId: { in: orderIds }, status: { in: ["ESTIMATED", "LOCKED", "MATURING", "FROZEN"] } },
    data: { status: "RELEASED" },
  });
  await tx.order.updateMany({ where: { id: { in: orderIds } }, data: { status: "CANCELLED", cancelledAt: now } });

  if (accounts.length) {
    const external = await accountId(tx, "SASPAY_EXTERNAL", null);
    const total = accounts.reduce((n, a) => n + a.balance, 0);
    await postTransaction(tx, {
      type: "ADJUSTMENT",
      idempotencyKey: "ops:demo-cleanup-before-live",
      memo: NOTE,
      lines: [...accounts.map((a) => ({ accountId: a.id, amount: -a.balance })), { accountId: external, amount: total }],
    });
  }

  await tx.profile.updateMany({ where: { id: { in: demoIds } }, data: { status: "SUSPENDED" } });
  await tx.shop.updateMany({ where: { id: { in: shopIds } }, data: { status: "SUSPENDED" } });
  await tx.setting.upsert({
    where: { key: DATABASE_ROLE_KEY },
    create: { key: DATABASE_ROLE_KEY, value: PRODUCTION_ROLE },
    update: { value: PRODUCTION_ROLE },
  });
  if (admin) {
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "ops.prepare-live",
        target: "database",
        data: { orders: orderIds.length, accounts: accounts.length, profiles: demoIds.length, shops: shopIds.length },
      },
    });
  }
}, MONEY_TX);

const sum = await db.ledgerLine.aggregate({ _sum: { amount: true } });
console.log(`\nFait. Somme du grand livre : ${sum._sum.amount ?? 0} (doit être 0).`);
await db.$disconnect();
