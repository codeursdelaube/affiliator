import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { accountId, postTransaction } from "@/server/ledger";
import { autoReceiveOrders, matureCommissions } from "@/server/orders/jobs";
import { applyShopAction, createOrder, markReceived, OrderError, reportProblem } from "@/server/orders/service";
import { AdminError, resolveDispute } from "@/server/admin/disputes";

/**
 * Cycle complet d'une commande sur la base de dev (données du seed) :
 * attribution, commission figée, blocage / libération sur le portefeuille, auto-achat,
 * et grand livre toujours équilibré (somme = 0, soldes = somme des lignes).
 */

type Link = NonNullable<Awaited<ReturnType<typeof findLink>>>;

function findLink() {
  return db.affiliateLink.findFirst({
    where: {
      affiliate: { status: "ACTIVE", promoCode: { not: null }, phone: { not: null } },
      product: {
        visible: true,
        available: true,
        inProgram: true,
        shop: { status: "ACTIVE", program: { is: { active: true } } },
      },
    },
    include: { affiliate: true, product: { include: { shop: { include: { program: true } } } } },
    orderBy: { createdAt: "asc" },
  });
}

let link: Link;
let ownerId: string;
const customerPhone = `+2289${String(Date.now()).slice(-7)}`;

async function balance(kind: "SHOP_AVAILABLE" | "SHOP_LOCKED" | "AFFILIATE_AVAILABLE", profileId: string) {
  const a = await db.ledgerAccount.findUnique({ where: { kind_profileId: { kind, profileId } } });
  return a?.balance ?? 0;
}

async function platformRevenue() {
  const a = await db.ledgerAccount.findFirst({ where: { kind: "PLATFORM_REVENUE", profileId: null } });
  return a?.balance ?? 0;
}

function order(input: Partial<Parameters<typeof createOrder>[0]> = {}) {
  return createOrder({
    shopSlug: link.product.shop.slug,
    productId: link.productId,
    customerName: "Test intégration",
    customerPhone,
    customerCity: "Lomé",
    note: null,
    quantity: 1,
    promoCode: null,
    cookieLinkId: null,
    ...input,
  });
}

beforeAll(async () => {
  const found = await findLink();
  if (!found) throw new Error("Aucun lien d'affilié dans la base : lancer npm run db:seed");
  link = found;
  ownerId = link.product.shop.ownerId;
  // L'affilié doit être accepté dans le programme pour être attribué.
  await db.programMembership.upsert({
    where: { programId_affiliateId: { programId: link.product.shop.program!.id, affiliateId: link.affiliateId } },
    create: { programId: link.product.shop.program!.id, affiliateId: link.affiliateId, status: "ACCEPTED" },
    update: { status: "ACCEPTED" },
  });
  // Recharge de test (idempotente) pour pouvoir confirmer des commandes.
  await db.$transaction(async (tx) => {
    const ext = await accountId(tx, "SASPAY_EXTERNAL", null);
    const available = await accountId(tx, "SHOP_AVAILABLE", ownerId);
    await postTransaction(tx, {
      type: "TOPUP",
      idempotencyKey: `test-topup:${ownerId}`,
      memo: "Recharge de test",
      lines: [
        { accountId: ext, amount: -50_000 },
        { accountId: available, amount: 50_000 },
      ],
    });
  });
});

afterAll(async () => {
  await db.$disconnect();
});

describe("cycle d'une commande", () => {
  it("commande via le lien : commission ESTIMATED, puis confirmée, livrée, reçue", async () => {
    const { number } = await order({ cookieLinkId: link.id, quantity: 2 });
    const created = await db.order.findUniqueOrThrow({ where: { number }, include: { commission: true } });
    expect(created.status).toBe("NEW");
    expect(created.attributedVia).toBe("LINK");
    expect(created.unitPrice).toBe(link.product.price);
    expect(created.commission?.status).toBe("ESTIMATED");
    const c = created.commission!;
    const total = c.affiliateAmount + c.platformFee;

    const before = await balance("SHOP_AVAILABLE", ownerId);
    const lockedBefore = await balance("SHOP_LOCKED", ownerId);
    await applyShopAction(created.shopId, created.id, "confirm");
    expect(await balance("SHOP_AVAILABLE", ownerId)).toBe(before - total);
    expect(await balance("SHOP_LOCKED", ownerId)).toBe(lockedBefore + total);

    await expect(applyShopAction(created.shopId, created.id, "confirm")).rejects.toBeInstanceOf(OrderError);
    // Une autre boutique ne peut pas agir sur cette commande.
    await expect(applyShopAction("autre-boutique", created.id, "cancel")).rejects.toBeInstanceOf(OrderError);

    await applyShopAction(created.shopId, created.id, "deliver");
    expect(await markReceived(created.id)).toBe(true);
    expect(await markReceived(created.id)).toBe(false);
    const received = await db.order.findUniqueOrThrow({ where: { id: created.id }, include: { commission: true } });
    expect(received.status).toBe("RECEIVED");
    expect(received.commission?.status).toBe("MATURING");
    expect(received.commission?.maturesAt?.getTime()).toBeGreaterThan(Date.now());
  });

  it("code promo prioritaire ; annulation après confirmation : montant rendu", async () => {
    const { number } = await order({ promoCode: link.affiliate.promoCode });
    const created = await db.order.findUniqueOrThrow({ where: { number } });
    expect(created.attributedVia).toBe("PROMO_CODE");
    const before = await balance("SHOP_AVAILABLE", ownerId);
    await applyShopAction(created.shopId, created.id, "confirm");
    await applyShopAction(created.shopId, created.id, "cancel");
    expect(await balance("SHOP_AVAILABLE", ownerId)).toBe(before);
    const commission = await db.commission.findUniqueOrThrow({ where: { orderId: created.id } });
    expect(commission.status).toBe("RELEASED");
  });

  it("code promo inconnu refusé", async () => {
    await expect(order({ promoCode: "CODEQUINEXISTEPAS" })).rejects.toMatchObject({ code: "promo_unknown" });
  });

  it("auto-achat : aucun lien, aucune commission", async () => {
    // Ce test réutilise toujours le numéro de l'affilié : on sort ses commandes de test précédentes
    // de la fenêtre « maxOrdersPerCustomerPerDay » (24 h) pour qu'il reste rejouable.
    await db.order.updateMany({
      where: { customerPhone: link.affiliate.phone!, customerName: "Test intégration" },
      data: { createdAt: new Date(Date.now() - 48 * 3600_000) },
    });
    const { number } = await order({ cookieLinkId: link.id, customerPhone: link.affiliate.phone! });
    const created = await db.order.findUniqueOrThrow({ where: { number }, include: { commission: true } });
    expect(created.commission).toBeNull();
    expect(created.linkId).toBeNull();
    await applyShopAction(created.shopId, created.id, "cancel");
  });

  it("crons : réception automatique après 72 h, puis validation et crédit de l'affilié", async () => {
    const { number } = await order({ cookieLinkId: link.id });
    const created = await db.order.findUniqueOrThrow({ where: { number }, include: { commission: true } });
    const c = created.commission!;
    await applyShopAction(created.shopId, created.id, "confirm");
    await applyShopAction(created.shopId, created.id, "deliver");

    // Livrée il y a 100 h sans contestation.
    await db.order.update({ where: { id: created.id }, data: { deliveredAt: new Date(Date.now() - 100 * 3600_000) } });
    await autoReceiveOrders();
    const received = await db.commission.findUniqueOrThrow({ where: { id: c.id } });
    expect(received.status).toBe("MATURING");

    // Délai de validation écoulé.
    await db.commission.update({ where: { id: c.id }, data: { maturesAt: new Date(Date.now() - 60_000) } });
    const locked = await balance("SHOP_LOCKED", ownerId);
    const earned = await balance("AFFILIATE_AVAILABLE", link.affiliateId);
    const revenue = await platformRevenue();
    await matureCommissions();
    await matureCommissions(); // rejouer ne fait rien

    const done = await db.order.findUniqueOrThrow({ where: { id: created.id }, include: { commission: true } });
    expect(done.status).toBe("VALIDATED");
    expect(done.commission?.status).toBe("AVAILABLE");
    expect(await balance("SHOP_LOCKED", ownerId)).toBe(locked - c.affiliateAmount - c.platformFee);
    expect(await balance("AFFILIATE_AVAILABLE", link.affiliateId)).toBe(earned + c.affiliateAmount);
    expect(await platformRevenue()).toBe(revenue + c.platformFee);
  });

  it("litige : la commission gelée n'est pas validée par le cron", async () => {
    const { number, confirmToken } = await order({ cookieLinkId: link.id });
    const created = await db.order.findUniqueOrThrow({ where: { number }, include: { commission: true } });
    await applyShopAction(created.shopId, created.id, "confirm");
    await applyShopAction(created.shopId, created.id, "deliver");
    await markReceived(created.id);
    await reportProblem(number, confirmToken, "Produit abîmé à la livraison");
    await db.commission.update({ where: { id: created.commission!.id }, data: { maturesAt: new Date(Date.now() - 60_000) } });
    await matureCommissions();
    const after = await db.order.findUniqueOrThrow({ where: { id: created.id }, include: { commission: true } });
    expect(after.status).toBe("DISPUTED");
    expect(after.commission?.status).toBe("FROZEN");
  });

  it("décision admin sur litige : payer l'affilié, ou rendre à la boutique ; une seule décision", async () => {
    const admin = await db.profile.findFirst({ where: { roles: { has: "ADMIN" } }, select: { id: true } });
    if (!admin) throw new Error("Aucun admin dans la base : lancer npm run db:seed");

    // Numéro client à part : la limite de commandes par client et par jour est déjà atteinte plus haut.
    let n = 0;
    async function disputed() {
      const phone = `+2287${String(Date.now() + n++).slice(-7)}`;
      const { number, confirmToken } = await order({ cookieLinkId: link.id, customerPhone: phone });
      const o = await db.order.findUniqueOrThrow({ where: { number }, include: { commission: true } });
      await applyShopAction(o.shopId, o.id, "confirm");
      await applyShopAction(o.shopId, o.id, "deliver");
      await reportProblem(number, confirmToken, "Colis jamais reçu");
      const d = await db.dispute.findFirstOrThrow({ where: { orderId: o.id, status: "OPEN" } });
      return { o, d, c: o.commission! };
    }

    // 1. En faveur de l'affilié : commande validée, commission créditée.
    const a = await disputed();
    const earned = await balance("AFFILIATE_AVAILABLE", link.affiliateId);
    const revenue = await platformRevenue();
    await resolveDispute(admin.id, a.d.id, "affiliate", "Livraison prouvée par la boutique");
    const afterA = await db.order.findUniqueOrThrow({ where: { id: a.o.id }, include: { commission: true } });
    const disputeA = await db.dispute.findUniqueOrThrow({ where: { id: a.d.id } });
    expect(afterA.status).toBe("VALIDATED");
    expect(afterA.commission?.status).toBe("AVAILABLE");
    expect(disputeA.status).toBe("RESOLVED_AFFILIATE");
    expect(disputeA.resolvedById).toBe(admin.id);
    expect(await balance("AFFILIATE_AVAILABLE", link.affiliateId)).toBe(earned + a.c.affiliateAmount);
    expect(await platformRevenue()).toBe(revenue + a.c.platformFee);
    await expect(resolveDispute(admin.id, a.d.id, "shop", "Deuxième décision")).rejects.toBeInstanceOf(AdminError);
    expect(await db.auditLog.count({ where: { action: "dispute.affiliate", target: `order:${a.o.number}` } })).toBe(1);

    // 2. En faveur de la boutique : commande annulée, montant rendu au disponible.
    const b = await disputed();
    const available = await balance("SHOP_AVAILABLE", ownerId);
    await resolveDispute(admin.id, b.d.id, "shop", "Le client n'a rien reçu");
    const afterB = await db.order.findUniqueOrThrow({ where: { id: b.o.id }, include: { commission: true } });
    expect(afterB.status).toBe("CANCELLED");
    expect(afterB.commission?.status).toBe("RELEASED");
    expect(await balance("SHOP_AVAILABLE", ownerId)).toBe(available + b.c.affiliateAmount + b.c.platformFee);
  });

  it("grand livre équilibré : somme = 0 et soldes = somme des lignes", async () => {
    const sum = await db.ledgerLine.aggregate({ _sum: { amount: true } });
    expect(sum._sum.amount ?? 0).toBe(0);
    const [accounts, lines] = await Promise.all([
      db.ledgerAccount.findMany(),
      db.ledgerLine.groupBy({ by: ["accountId"], _sum: { amount: true } }),
    ]);
    for (const a of accounts) {
      expect(a.balance).toBe(lines.find((l) => l.accountId === a.id)?._sum.amount ?? 0);
    }
  });
});
