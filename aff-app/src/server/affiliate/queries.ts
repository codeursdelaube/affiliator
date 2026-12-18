import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { earnPerUnit, sortCatalog, type CatalogSort } from "@/lib/affiliate";
import { newLinkCode } from "@/lib/codes";
import { env } from "@/lib/env";
import { resolveShopCoords } from "@/lib/geo";
import { formatFcfa } from "@/lib/format";
import { findCountry } from "@/lib/phone";
import type { TrustSummary } from "@/lib/trust";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { getShopTrust } from "@/server/shop/queries";

/**
 * Lectures de l'espace affilié. Chaque fonction reçoit l'id de l'affilié connecté
 * (vérifié par requireRole("AFFILIATE") dans la page ou l'action appelante).
 */

/**
 * Produits partageables par cet affilié : visibles, dans le programme, boutique active et non la sienne,
 * programme actif où il n'est pas exclu. `withBalance` : la boutique doit avoir un solde disponible
 * (à 0, ses produits sortent du catalogue — section 6.2).
 */
export function shareableProductWhere(
  affiliateId: string,
  withBalance = true,
  countryDial?: string,
): Prisma.ProductWhereInput {
  return {
    visible: true,
    blockedAt: null,
    inProgram: true,
    shop: {
      status: "ACTIVE",
      ownerId: { not: affiliateId },
      ...(countryDial ? { whatsapp: { startsWith: `+${countryDial}` } } : {}),
      owner: {
        status: "ACTIVE",
        ...(withBalance ? { ledgerAccounts: { some: { kind: "SHOP_AVAILABLE", balance: { gt: 0 } } } } : {}),
      },
      program: { is: { active: true, memberships: { none: { affiliateId, status: "EXCLUDED" } } } },
    },
  };
}

const catalogSelect = (affiliateId: string) =>
  ({
    id: true,
    title: true,
    price: true,
    category: true,
    available: true,
    createdAt: true,
    images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
    shop: {
      select: {
        id: true,
        name: true,
        slug: true,
        verified: true,
        program: {
          select: {
            id: true,
            type: true,
            value: true,
            requiresApproval: true,
            memberships: { where: { affiliateId }, select: { status: true } },
          },
        },
      },
    },
  }) satisfies Prisma.ProductSelect;

type CatalogRow = Prisma.ProductGetPayload<{ select: ReturnType<typeof catalogSelect> }>;

export type CatalogItem = Omit<CatalogRow, "shop"> & {
  earn: number;
  membership: "PENDING" | "ACCEPTED" | "REJECTED" | "EXCLUDED" | null;
  shop: Omit<CatalogRow["shop"], "program"> & { trust: TrustSummary };
  programId: string;
  requiresApproval: boolean;
};

/** Nombre maximum de produits examinés pour un affichage du catalogue (tri par commission en mémoire). */
const CATALOG_SCAN = 300;

async function toCatalogItems(rows: CatalogRow[], platformRateBps: number): Promise<CatalogItem[]> {
  const shopIds = [...new Set(rows.map((r) => r.shop.id))];
  const trusts = new Map(await Promise.all(shopIds.map(async (id) => [id, await getShopTrust(id)] as const)));
  return rows.flatMap((row) => {
    const { program, ...shop } = row.shop;
    if (!program) return [];
    return [
      {
        ...row,
        shop: { ...shop, trust: trusts.get(shop.id)! },
        earn: earnPerUnit({ type: program.type, value: program.value }, row.price, platformRateBps),
        membership: program.memberships[0]?.status ?? null,
        programId: program.id,
        requiresApproval: program.requiresApproval,
      },
    ];
  });
}

export async function getCatalog(
  affiliateId: string,
  filters: { q?: string; category?: string; sort: CatalogSort; countryDial?: string },
): Promise<CatalogItem[]> {
  const where: Prisma.ProductWhereInput = { AND: [shareableProductWhere(affiliateId, true, filters.countryDial)] };
  if (filters.category) where.category = filters.category;
  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { shop: { name: { contains: filters.q, mode: "insensitive" } } },
    ];
  }
  const [rows, settings] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: CATALOG_SCAN,
      select: catalogSelect(affiliateId),
    }),
    getSettings(),
  ]);
  return sortCatalog(await toCatalogItems(rows, settings.platformRateBps), filters.sort);
}

/** Produits déjà partageables (adhésion acceptée), meilleure commission d'abord. */
export async function getShareSuggestions(
  affiliateId: string,
  take = 4,
  countryDial?: string,
): Promise<CatalogItem[]> {
  const [rows, settings] = await Promise.all([
    db.product.findMany({
      where: {
        AND: [
          shareableProductWhere(affiliateId, true, countryDial),
          {
            available: true,
            shop: { program: { is: { memberships: { some: { affiliateId, status: "ACCEPTED" } } } } },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: CATALOG_SCAN,
      select: catalogSelect(affiliateId),
    }),
    getSettings(),
  ]);
  return sortCatalog(await toCatalogItems(rows, settings.platformRateBps), "commission").slice(0, take);
}

/** Fiche produit du kit de partage (le solde de la boutique n'est pas exigé : simple avertissement). */
export async function getKitProduct(affiliateId: string, productId: string, countryDial?: string) {
  const [product, settings] = await Promise.all([
    db.product.findFirst({
      where: { id: productId, ...shareableProductWhere(affiliateId, false, countryDial) },
      select: {
        ...catalogSelect(affiliateId),
        description: true,
        images: { orderBy: { position: "asc" }, select: { url: true } },
        shop: {
          select: {
            ...catalogSelect(affiliateId).shop.select,
            owner: {
              select: { ledgerAccounts: { where: { kind: "SHOP_AVAILABLE" }, select: { balance: true } } },
            },
          },
        },
      },
    }),
    getSettings(),
  ]);
  if (!product) return null;
  const [item] = await toCatalogItems([product], settings.platformRateBps);
  if (!item) return null;
  return {
    ...item,
    description: product.description,
    images: product.images,
    shopHasBalance: (product.shop.owner.ledgerAccounts[0]?.balance ?? 0) > 0,
  };
}

export type MapShopItem = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  verified: boolean;
  lat: number;
  lng: number;
  productCount: number;
  commissionLabel: string;
};

/** Boutiques actives du pays de l'affilié, positionnées pour la carte Leaflet. */
export async function getCatalogShopsForMap(affiliateId: string, countryCode: string): Promise<MapShopItem[]> {
  const country = findCountry(countryCode);
  if (!country) return [];
  const shops = await db.shop.findMany({
    where: {
      status: "ACTIVE",
      ownerId: { not: affiliateId },
      whatsapp: { startsWith: `+${country.dial}` },
      owner: {
        status: "ACTIVE",
        ledgerAccounts: { some: { kind: "SHOP_AVAILABLE", balance: { gt: 0 } } },
      },
      program: { is: { active: true, memberships: { none: { affiliateId, status: "EXCLUDED" } } } },
      products: { some: { visible: true, blockedAt: null, inProgram: true } },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      verified: true,
      program: { select: { type: true, value: true } },
      _count: { select: { products: { where: { visible: true, blockedAt: null, inProgram: true } } } },
    },
    orderBy: [{ verified: "desc" }, { name: "asc" }],
    take: 200,
  });
  return shops.map((s) => {
    const [lat, lng] = resolveShopCoords(country.code, s.city, s.id);
    const commissionLabel =
      s.program?.type === "PERCENT"
        ? `${s.program.value} %`
        : s.program
          ? formatFcfa(s.program.value)
          : "";
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      city: s.city,
      verified: s.verified,
      lat,
      lng,
      productCount: s._count.products,
      commissionLabel,
    };
  });
}

/** Lien court de l'affilié pour ce produit, créé au besoin (code unique, nouvel essai en cas de collision). */
export async function ensureAffiliateLink(affiliateId: string, productId: string) {
  const existing = await db.affiliateLink.findUnique({
    where: { affiliateId_productId: { affiliateId, productId } },
  });
  if (existing) return existing;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await db.affiliateLink.create({ data: { affiliateId, productId, code: newLinkCode() } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      // Deux onglets ouverts en même temps : le lien a pu être créé par l'autre requête.
      const raced = await db.affiliateLink.findUnique({
        where: { affiliateId_productId: { affiliateId, productId } },
      });
      if (raced) return raced;
    }
  }
  throw new Error("Impossible de créer un code de lien unique");
}

export function linkUrl(code: string): string {
  return new URL(`/p/${code}`, env().NEXT_PUBLIC_APP_URL).toString();
}

/** Soldes de l'affilié : disponible (grand livre), en attente (commissions bloquées), déjà retiré. */
export async function getAffiliateMoney(affiliateId: string) {
  const [available, pending, withdrawn, inPayout] = await Promise.all([
    db.ledgerAccount.findUnique({
      where: { kind_profileId: { kind: "AFFILIATE_AVAILABLE", profileId: affiliateId } },
      select: { balance: true },
    }),
    db.commission.aggregate({
      where: { affiliateId, status: { in: ["LOCKED", "MATURING", "FROZEN"] } },
      _sum: { affiliateAmount: true },
    }),
    db.payout.aggregate({ where: { profileId: affiliateId, status: "SUCCEEDED" }, _sum: { amount: true } }),
    db.ledgerAccount.findUnique({
      where: { kind_profileId: { kind: "AFFILIATE_PAYOUT_PENDING", profileId: affiliateId } },
      select: { balance: true },
    }),
  ]);
  return {
    available: available?.balance ?? 0,
    pending: pending._sum.affiliateAmount ?? 0,
    withdrawn: withdrawn._sum.amount ?? 0,
    inPayout: inPayout?.balance ?? 0,
  };
}

/** Compteurs du tableau de bord : clics humains, commandes attribuées, commissions validées. */
export async function getAffiliateCounters(affiliateId: string) {
  const [clicks, orders, validated] = await Promise.all([
    db.click.count({ where: { isBot: false, link: { affiliateId } } }),
    db.commission.count({ where: { affiliateId } }),
    db.commission.count({ where: { affiliateId, status: "AVAILABLE" } }),
  ]);
  return { clicks, orders, validated };
}

/** Mes liens : produit, clics humains, commandes, gains (validés et en attente). */
export async function getAffiliateLinks(affiliateId: string) {
  const links = await db.affiliateLink.findMany({
    where: { affiliateId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      code: true,
      createdAt: true,
      product: {
        select: {
          id: true,
          title: true,
          price: true,
          visible: true,
          blockedAt: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          shop: { select: { name: true } },
        },
      },
      _count: { select: { clicks: { where: { isBot: false } }, orders: true } },
    },
  });
  if (links.length === 0) return [];
  // Gains par lien : validés (disponibles) et en attente (bloqués, en maturation, gelés).
  const perLink = await db.$queryRaw<{ linkId: string; earned: bigint; pending: bigint }[]>`
    SELECT o."linkId",
      COALESCE(SUM(c."affiliateAmount") FILTER (WHERE c.status = 'AVAILABLE'), 0) AS earned,
      COALESCE(SUM(c."affiliateAmount") FILTER (WHERE c.status IN ('LOCKED', 'MATURING', 'FROZEN')), 0) AS pending
    FROM "Commission" c JOIN "Order" o ON o.id = c."orderId"
    WHERE c."affiliateId" = ${affiliateId}::uuid AND o."linkId" IS NOT NULL
    GROUP BY o."linkId"`;
  const byLink = new Map(
    perLink.map((r) => [r.linkId, { earned: Number(r.earned), pending: Number(r.pending) }]),
  );
  return links.map((l) => ({
    ...l,
    url: linkUrl(l.code),
    clicks: l._count.clicks,
    orders: l._count.orders,
    earned: byLink.get(l.id)?.earned ?? 0,
    pending: byLink.get(l.id)?.pending ?? 0,
  }));
}

export const COMMISSION_FILTERS = ["toutes", "en-attente", "disponibles", "annulees"] as const;
export type CommissionFilter = (typeof COMMISSION_FILTERS)[number];

const FILTER_STATUSES: Record<CommissionFilter, Prisma.CommissionWhereInput["status"]> = {
  toutes: undefined,
  "en-attente": { in: ["ESTIMATED", "LOCKED", "MATURING", "FROZEN"] },
  disponibles: "AVAILABLE",
  annulees: "RELEASED",
};

/** Commissions de l'affilié avec la commande (sans les coordonnées du client : vie privée). */
export async function getAffiliateCommissions(affiliateId: string, filter: CommissionFilter) {
  const [rows, counts] = await Promise.all([
    db.commission.findMany({
      where: { affiliateId, status: FILTER_STATUSES[filter] },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        affiliateAmount: true,
        status: true,
        maturesAt: true,
        createdAt: true,
        order: {
          select: {
            number: true,
            quantity: true,
            status: true,
            attributedVia: true,
            product: { select: { title: true } },
            shop: { select: { name: true } },
          },
        },
      },
    }),
    db.commission.groupBy({ by: ["status"], where: { affiliateId }, _count: { _all: true } }),
  ]);
  const count = (statuses: string[]) =>
    counts.filter((c) => statuses.includes(c.status)).reduce((s, c) => s + c._count._all, 0);
  return {
    rows,
    counts: {
      toutes: count(["ESTIMATED", "LOCKED", "MATURING", "FROZEN", "AVAILABLE", "RELEASED"]),
      "en-attente": count(["ESTIMATED", "LOCKED", "MATURING", "FROZEN"]),
      disponibles: count(["AVAILABLE"]),
      annulees: count(["RELEASED"]),
    } satisfies Record<CommissionFilter, number>,
  };
}
