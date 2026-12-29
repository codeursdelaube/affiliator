import "server-only";
import { timingSafeEqual } from "node:crypto";
import { addDays } from "date-fns";
import { Prisma } from "@/generated/prisma/client";
import { computeCommission } from "@/lib/commission";
import { newConfirmToken, newOrderNumber } from "@/lib/codes";
import {
  allowedFrom,
  chooseAttribution,
  type AttributionCandidate,
  type ShopOrderAction,
} from "@/lib/orders";
import { ensureAffiliateLink } from "@/server/affiliate/queries";
import { db } from "@/server/db";
import { InsufficientFundsError, lockCommission, MONEY_TX, releaseCommission } from "@/server/ledger";
import { getSettings } from "@/server/settings";

/**
 * Cycle de vie des commandes (section 6.3). Toute écriture d'argent passe par src/server/ledger,
 * dans la même transaction que le changement de statut de la commande et de la commission.
 * Les changements de statut sont « conditionnels » (updateMany … where status = attendu) :
 * deux clics simultanés ne peuvent pas appliquer deux fois la même transition.
 */

export class OrderError extends Error {
  constructor(
    readonly code:
      | "not_found"
      | "unavailable"
      | "too_many"
      | "promo_unknown"
      | "conflict"
      | "insufficient_funds"
      | "bad_token",
  ) {
    super(code);
    this.name = "OrderError";
  }
}

// ---------------------------------------------------------------------------
// Création (formulaire client)
// ---------------------------------------------------------------------------

export type NewOrderInput = {
  shopSlug: string;
  productId: string;
  customerName: string;
  customerPhone: string; // E.164 validé
  customerCity: string | null;
  note: string | null;
  quantity: number;
  promoCode: string | null; // normalisé
  cookieLinkId: string | null;
};

/** L'affilié peut-il toucher une commission sur ce produit ? (accepté, programme actif, pas la boutique) */
async function eligibleAffiliate(
  affiliateId: string,
  product: { id: string; inProgram: boolean; shop: { ownerId: string; program: { id: string; active: boolean } | null } },
): Promise<boolean> {
  const program = product.shop.program;
  if (!program?.active || !product.inProgram || affiliateId === product.shop.ownerId) return false;
  const membership = await db.programMembership.findUnique({
    where: { programId_affiliateId: { programId: program.id, affiliateId } },
    select: { status: true, affiliate: { select: { status: true, roles: true } } },
  });
  return (
    membership?.status === "ACCEPTED" &&
    membership.affiliate.status === "ACTIVE" &&
    membership.affiliate.roles.includes("AFFILIATE")
  );
}

/** Affilié attribué par le cookie du dernier lien ouvert (même boutique uniquement), sans le valider. */
export async function cookieAffiliate(cookieLinkId: string | null, shopId: string) {
  if (!cookieLinkId || cookieLinkId.length > 40) return null;
  const link = await db.affiliateLink.findUnique({
    where: { id: cookieLinkId },
    select: {
      affiliateId: true,
      product: { select: { shopId: true } },
      affiliate: { select: { fullName: true, promoCode: true } },
    },
  });
  if (!link || link.product.shopId !== shopId) return null;
  return { affiliateId: link.affiliateId, fullName: link.affiliate.fullName, promoCode: link.affiliate.promoCode };
}

/**
 * Affilié qui recommande ce produit au visiteur (cookie du dernier lien, affilié éligible) :
 * badge « Recommandé par … » et code promo prérempli sur la page produit.
 */
export async function recommendingAffiliate(cookieLinkId: string | null, productId: string) {
  if (!cookieLinkId) return null;
  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      inProgram: true,
      shopId: true,
      shop: { select: { ownerId: true, program: { select: { id: true, active: true } } } },
    },
  });
  if (!product) return null;
  const affiliate = await cookieAffiliate(cookieLinkId, product.shopId);
  if (!affiliate || !(await eligibleAffiliate(affiliate.affiliateId, product))) return null;
  return { firstName: affiliate.fullName.split(" ")[0], promoCode: affiliate.promoCode };
}

export async function createOrder(input: NewOrderInput): Promise<{ number: string; confirmToken: string }> {
  const product = await db.product.findFirst({
    where: { id: input.productId, visible: true, blockedAt: null, shop: { slug: input.shopSlug, status: "ACTIVE" } },
    select: {
      id: true,
      price: true,
      available: true,
      inProgram: true,
      shopId: true,
      shop: {
        select: {
          ownerId: true,
          owner: { select: { status: true } },
          program: { select: { id: true, active: true, type: true, value: true } },
        },
      },
    },
  });
  if (!product || product.shop.owner.status !== "ACTIVE") throw new OrderError("not_found");
  if (!product.available) throw new OrderError("unavailable");

  const settings = await getSettings();
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await db.order.count({ where: { customerPhone: input.customerPhone, createdAt: { gte: since } } });
  if (recent >= settings.maxOrdersPerCustomerPerDay) throw new OrderError("too_many");

  // Candidats d'attribution : code promo saisi, puis cookie du dernier lien.
  let promo: AttributionCandidate | null = null;
  if (input.promoCode) {
    const owner = await db.profile.findUnique({ where: { promoCode: input.promoCode }, select: { id: true } });
    if (!owner) throw new OrderError("promo_unknown");
    if (await eligibleAffiliate(owner.id, product)) promo = { affiliateId: owner.id, source: "PROMO_CODE" };
  }
  let cookie: AttributionCandidate | null = null;
  if (!promo) {
    const fromCookie = await cookieAffiliate(input.cookieLinkId, product.shopId);
    if (fromCookie && (await eligibleAffiliate(fromCookie.affiliateId, product))) {
      cookie = { affiliateId: fromCookie.affiliateId, source: "LINK" };
    }
  }
  let phoneBinding: AttributionCandidate | null = null;
  if (!promo && !cookie) {
    const binding = await db.affiliatePhoneBinding.findUnique({
      where: { shopId_customerPhone: { shopId: product.shopId, customerPhone: input.customerPhone } },
      select: { affiliateId: true, expiresAt: true },
    });
    if (binding && binding.expiresAt > new Date() && (await eligibleAffiliate(binding.affiliateId, product))) {
      phoneBinding = { affiliateId: binding.affiliateId, source: "LINK" };
    }
  }
  const candidateId = (promo ?? cookie ?? phoneBinding)?.affiliateId;
  const phones = candidateId
    ? await db.profile.findUnique({ where: { id: candidateId }, select: { phone: true, payoutPhone: true } })
    : null;
  const attribution = chooseAttribution({
    promo,
    cookie,
    phoneBinding,
    customerPhone: input.customerPhone,
    affiliatePhones: candidateId ? { [candidateId]: [phones?.phone, phones?.payoutPhone] } : {},
  });

  const program = product.shop.program;
  const amounts =
    attribution && program
      ? computeCommission(
          { type: program.type, value: program.value },
          product.price,
          input.quantity,
          settings.platformRateBps,
        )
      : null;
  const link = attribution ? await ensureAffiliateLink(attribution.affiliateId, product.id) : null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const number = newOrderNumber();
    const confirmToken = newConfirmToken();
    try {
      const created = await db.order.create({
        data: {
          number,
          confirmToken,
          shopId: product.shopId,
          productId: product.id,
          linkId: link?.id ?? null,
          attributedVia: attribution?.source ?? null,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          customerCity: input.customerCity,
          note: input.note,
          quantity: input.quantity,
          unitPrice: product.price,
          events: {
            create: { fromStatus: null, toStatus: "NEW", actorRole: "CUSTOMER" },
          },
          commission:
            attribution && program && amounts && amounts.affiliateAmount > 0
              ? {
                  create: {
                    affiliateId: attribution.affiliateId,
                    affiliateAmount: amounts.affiliateAmount,
                    platformFee: amounts.platformFee,
                    rateType: program.type,
                    rateValue: program.value,
                    platformRateBps: settings.platformRateBps,
                  },
                }
              : undefined,
        },
        select: { id: true },
      });
      // Lie le numéro client à l'affilié pendant 30 jours pour cette boutique (même en changeant d'appareil).
      if (attribution && created.id) {
        const expiresAt = addDays(new Date(), 30);
        await db.affiliatePhoneBinding
          .upsert({
            where: { shopId_customerPhone: { shopId: product.shopId, customerPhone: input.customerPhone } },
            create: {
              shopId: product.shopId,
              customerPhone: input.customerPhone,
              affiliateId: attribution.affiliateId,
              expiresAt,
            },
            update: { affiliateId: attribution.affiliateId, expiresAt },
          })
          .catch(() => undefined);
      }
      return { number, confirmToken };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
  }
  throw new Error("Impossible de générer un numéro de commande unique");
}

// ---------------------------------------------------------------------------
// Actions de la boutique
// ---------------------------------------------------------------------------

const orderForAction = {
  id: true,
  status: true,
  shopId: true,
  shop: { select: { ownerId: true, slug: true } },
  commission: {
    select: {
      id: true,
      status: true,
      affiliateId: true,
      affiliateAmount: true,
      platformFee: true,
      affiliate: { select: { status: true } },
    },
  },
  product: { select: { shop: { select: { program: { select: { id: true } } } } } },
} as const;

/**
 * Applique une action de la boutique propriétaire. `shopId` vient de requireShop() : une boutique
 * ne peut jamais agir sur la commande d'une autre.
 */
export async function applyShopAction(shopId: string, orderId: string, action: ShopOrderAction): Promise<void> {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId, shopId }, select: orderForAction });
    if (!order) throw new OrderError("not_found");
    const now = new Date();
    const data =
      action === "confirm"
        ? { status: "CONFIRMED" as const, confirmedAt: now }
        : action === "deliver"
          ? { status: "DELIVERED" as const, deliveredAt: now }
          : { status: "CANCELLED" as const, cancelledAt: now };
    const moved = await tx.order.updateMany({
      where: { id: order.id, shopId, status: { in: [...allowedFrom(action)] } },
      data,
    });
    if (moved.count !== 1) throw new OrderError("conflict");
    const nextStatus =
      action === "confirm" ? "CONFIRMED" : action === "deliver" ? "DELIVERED" : "CANCELLED";
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: nextStatus,
        actorRole: "SHOP",
        actorId: order.shop.ownerId,
      },
    });

    const c = order.commission;
    if (!c) return;
    const money = {
      orderId: order.id,
      shopOwnerId: order.shop.ownerId,
      affiliateId: c.affiliateId,
      affiliateAmount: c.affiliateAmount,
      platformFee: c.platformFee,
    };

    if (action === "confirm" && c.status === "ESTIMATED") {
      // Affilié suspendu ou exclu depuis la commande : pas de commission à bloquer.
      const programId = order.product.shop.program?.id;
      const membership = programId
        ? await tx.programMembership.findUnique({
            where: { programId_affiliateId: { programId, affiliateId: c.affiliateId } },
            select: { status: true },
          })
        : null;
      if (c.affiliate.status !== "ACTIVE" || membership?.status !== "ACCEPTED") {
        await tx.commission.update({ where: { id: c.id }, data: { status: "RELEASED" } });
        return;
      }
      try {
        await lockCommission(tx, money);
      } catch (error) {
        if (error instanceof InsufficientFundsError) throw new OrderError("insufficient_funds");
        throw error;
      }
      await tx.commission.update({ where: { id: c.id }, data: { status: "LOCKED" } });
    }

    if (action === "cancel") {
      if (c.status === "LOCKED") await releaseCommission(tx, money);
      if (c.status === "ESTIMATED" || c.status === "LOCKED") {
        await tx.commission.update({ where: { id: c.id }, data: { status: "RELEASED" } });
      }
    }
  }, MONEY_TX);
}

// ---------------------------------------------------------------------------
// Client : lien de confirmation de réception (sans compte, protégé par un jeton)
// ---------------------------------------------------------------------------

function sameToken(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Commande vue par son client : numéro + jeton secret reçu à la commande. */
export async function getCustomerOrder(number: string, token: string | undefined) {
  if (!token || !/^CMD-[A-Z0-9]{6}$/.test(number) || token.length > 64) return null;
  const order = await db.order.findUnique({
    where: { number },
    select: {
      id: true,
      number: true,
      status: true,
      confirmToken: true,
      customerName: true,
      customerCity: true,
      quantity: true,
      unitPrice: true,
      createdAt: true,
      deliveredAt: true,
      receivedAt: true,
      product: { select: { id: true, title: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      shop: { select: { name: true, slug: true, whatsapp: true } },
    },
  });
  if (!order || !sameToken(order.confirmToken, token)) return null;
  return order;
}

/** « Oui, j'ai bien reçu » : RECEIVED, la commission mûrit pendant le délai de validation du programme. */
export async function confirmReceipt(number: string, token: string): Promise<void> {
  const order = await getCustomerOrder(number, token);
  if (!order) throw new OrderError("bad_token");
  await markReceived(order.id);
}

/**
 * Passage à « reçue » (client ou, en phase 6, automatiquement après autoReceiveHours sans contestation).
 * Sans commission, la commande est directement validée.
 */
export async function markReceived(orderId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        commission: { select: { id: true, status: true } },
        shop: { select: { program: { select: { validationDays: true } } } },
      },
    });
    if (!order) throw new OrderError("not_found");
    const now = new Date();
    const hasCommission = order.commission?.status === "LOCKED";
    const nextStatus = hasCommission ? "RECEIVED" : "VALIDATED";
    const moved = await tx.order.updateMany({
      where: { id: orderId, status: "DELIVERED" },
      data: { status: nextStatus, receivedAt: now },
    });
    if (moved.count !== 1) return false;
    await tx.orderEvent.create({
      data: { orderId, fromStatus: "DELIVERED", toStatus: nextStatus, actorRole: "CUSTOMER" },
    });
    if (hasCommission && order.commission) {
      const settings = await getSettings();
      const days = order.shop.program?.validationDays ?? settings.defaultValidationDays;
      await tx.commission.update({
        where: { id: order.commission.id },
        data: { status: "MATURING", maturesAt: addDays(now, days) },
      });
    }
    return true;
  }, MONEY_TX);
}

/** « J'ai un problème » : litige ouvert par le client, commission gelée jusqu'à la décision de l'admin. */
export async function reportProblem(number: string, token: string, reason: string): Promise<void> {
  const order = await getCustomerOrder(number, token);
  if (!order) throw new OrderError("bad_token");
  await db.$transaction(async (tx) => {
    const moved = await tx.order.updateMany({
      where: { id: order.id, status: { in: ["CONFIRMED", "DELIVERED", "RECEIVED"] } },
      data: { status: "DISPUTED" },
    });
    if (moved.count !== 1) throw new OrderError("conflict");
    await tx.orderEvent.create({
      data: { orderId: order.id, fromStatus: order.status, toStatus: "DISPUTED", actorRole: "CUSTOMER", reason },
    });
    await tx.commission.updateMany({
      where: { orderId: order.id, status: { in: ["LOCKED", "MATURING"] } },
      data: { status: "FROZEN" },
    });
    await tx.dispute.create({ data: { orderId: order.id, openedById: null, reason } });
  }, MONEY_TX);
}
