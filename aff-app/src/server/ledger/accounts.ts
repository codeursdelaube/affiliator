import "server-only";
import type { Prisma, Role } from "@/generated/prisma/client";

/**
 * Comptes du grand livre d'un utilisateur, créés à zéro selon ses rôles.
 * Fait partie du module ledger : seul ce dossier écrit dans les tables du grand livre.
 */
export async function ensureLedgerAccounts(tx: Prisma.TransactionClient, profileId: string, roles: Role[]) {
  const kinds = [
    ...(roles.includes("SHOP") ? (["SHOP_AVAILABLE", "SHOP_LOCKED"] as const) : []),
    ...(roles.includes("AFFILIATE") ? (["AFFILIATE_AVAILABLE", "AFFILIATE_PAYOUT_PENDING"] as const) : []),
  ];
  for (const kind of kinds) {
    await tx.ledgerAccount.upsert({
      where: { kind_profileId: { kind, profileId } },
      create: { kind, profileId },
      update: {},
    });
  }
}
