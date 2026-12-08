import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Profile } from "@/generated/prisma/client";
import { trustSummary, type TrustSummary } from "@/lib/trust";
import { requireRole } from "@/server/auth";
import { db } from "@/server/db";

/** Boutique du propriétaire connecté (ou null s'il ne l'a pas encore créée). */
export const getOwnShop = cache(async (ownerId: string) =>
  db.shop.findUnique({ where: { ownerId }, include: { program: true } }),
);

/** Rôle boutique + boutique créée ; sinon renvoi vers les paramètres pour la créer. */
export async function requireShop(): Promise<{
  profile: Profile;
  shop: NonNullable<Awaited<ReturnType<typeof getOwnShop>>>;
}> {
  const profile = await requireRole("SHOP");
  const shop = await getOwnShop(profile.id);
  if (!shop) redirect("/boutique/parametres");
  return { profile, shop };
}

/** Statistiques de confiance d'une boutique (commandes terminées, litiges, délai de confirmation). */
export async function getShopTrust(shopId: string): Promise<TrustSummary> {
  const [byStatus, disputes, delay] = await Promise.all([
    db.order.groupBy({
      by: ["status"],
      where: { shopId, status: { in: ["VALIDATED", "CANCELLED", "DISPUTED"] } },
      _count: { _all: true },
    }),
    db.dispute.count({ where: { order: { shopId } } }),
    db.$queryRaw<{ hours: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM ("confirmedAt" - "createdAt")) / 3600)::float8 AS hours
      FROM "Order" WHERE "shopId" = ${shopId} AND "confirmedAt" IS NOT NULL`,
  ]);
  const count = (s: string) => byStatus.find((r) => r.status === s)?._count._all ?? 0;
  const validated = count("VALIDATED");
  return trustSummary({
    validated,
    closed: validated + count("CANCELLED") + count("DISPUTED"),
    disputes,
    avgConfirmHours: delay[0]?.hours ?? null,
  });
}
