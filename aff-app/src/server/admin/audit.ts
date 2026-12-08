import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

/**
 * Journal d'audit : chaque action d'un admin y est écrite (qui, quoi, sur quoi, détails).
 * Passer `tx` pour l'écrire dans la même transaction que l'action.
 */
export async function audit(
  actorId: string,
  action: string,
  target: string,
  data?: Prisma.InputJsonValue,
  tx: Prisma.TransactionClient = db,
): Promise<void> {
  await tx.auditLog.create({ data: { actorId, action, target, data } });
}
