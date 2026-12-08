import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { accountId, postTransaction } from "@/server/ledger";
import { applyShopAction, createOrder, markReceived, OrderError } from "@/server/orders/service";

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

async function balance(kind: "SHOP_AVAILABLE" | "SHOP_LOCKED", profileId: string) {
  const a = await db.ledgerAccount.findUnique({ where: { kind_profileId: { kind, profileId } } });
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
    const { number } = await order({ cookieLinkId: link.id, customerPhone: link.affiliate.phone! });
    const created = await db.order.findUniqueOrThrow({ where: { number }, include: { commission: true } });
    expect(created.commission).toBeNull();
    expect(created.linkId).toBeNull();
    await applyShopAction(created.shopId, created.id, "cancel");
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
