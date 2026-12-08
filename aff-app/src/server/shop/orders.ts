import "server-only";
import type { OrderStatus, Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

/** Filtres de la page Commandes (slug d'URL → statuts). */
export const ORDER_FILTERS = {
  toutes: null,
  nouvelles: ["NEW"],
  confirmees: ["CONFIRMED"],
  livrees: ["DELIVERED"],
  recues: ["RECEIVED", "VALIDATED"],
  annulees: ["CANCELLED"],
  litiges: ["DISPUTED"],
} as const satisfies Record<string, readonly OrderStatus[] | null>;

export type OrderFilter = keyof typeof ORDER_FILTERS;

export function parseOrderFilter(value: unknown): OrderFilter {
  return typeof value === "string" && value in ORDER_FILTERS ? (value as OrderFilter) : "toutes";
}

/** Commandes de la boutique (les plus récentes d'abord), avec compteurs par filtre. */
export async function getShopOrders(shopId: string, filter: OrderFilter, q: string) {
  const statuses = ORDER_FILTERS[filter];
  const where: Prisma.OrderWhereInput = { shopId };
  if (statuses) where.status = { in: [...statuses] };
  const query = q.trim().slice(0, 60);
  if (query) {
    where.OR = [
      { number: { contains: query, mode: "insensitive" } },
      { customerName: { contains: query, mode: "insensitive" } },
      { customerPhone: { contains: query.replace(/[\s.-]/g, "") } },
      { product: { title: { contains: query, mode: "insensitive" } } },
    ];
  }
  const [rows, grouped] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        number: true,
        status: true,
        quantity: true,
        unitPrice: true,
        customerName: true,
        customerCity: true,
        createdAt: true,
        product: { select: { title: true } },
        commission: { select: { affiliateAmount: true, platformFee: true, status: true } },
        link: { select: { affiliate: { select: { fullName: true } } } },
      },
    }),
    db.order.groupBy({ by: ["status"], where: { shopId }, _count: { _all: true } }),
  ]);
  const byStatus = (s: readonly OrderStatus[]) =>
    grouped.filter((g) => s.includes(g.status)).reduce((n, g) => n + g._count._all, 0);
  const counts = Object.fromEntries(
    (Object.keys(ORDER_FILTERS) as OrderFilter[]).map((f) => {
      const s = ORDER_FILTERS[f];
      return [f, s ? byStatus(s) : grouped.reduce((n, g) => n + g._count._all, 0)];
    }),
  ) as Record<OrderFilter, number>;
  return { rows, counts };
}

/** Une commande de CETTE boutique (null si elle appartient à une autre). */
export async function getShopOrder(shopId: string, orderId: string) {
  return db.order.findFirst({
    where: { id: orderId, shopId },
    include: {
      product: { select: { id: true, title: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      commission: true,
      link: { select: { affiliate: { select: { fullName: true } } } },
      disputes: { orderBy: { createdAt: "desc" }, select: { id: true, reason: true, status: true, createdAt: true } },
    },
  });
}
