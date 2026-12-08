import "server-only";
import { Prisma, type Role } from "@/generated/prisma/client";
import { promoCodeBase, promoCodeCandidate } from "@/lib/profile-rules";
import { db } from "@/server/db";
import { ensureLedgerAccounts } from "@/server/ledger/accounts";

/** Le numéro saisi appartient déjà à un autre compte (un numéro = un compte). */
export class PhoneTakenError extends Error {
  constructor() {
    super("Numéro déjà utilisé par un autre compte");
  }
}

/** Attribue un code promo unique (KOFFI10, KOFFI37…) ; réessaie en cas de collision. */
async function assignPromoCode(tx: Prisma.TransactionClient, profileId: string, fullName: string) {
  const base = promoCodeBase(fullName);
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = promoCodeCandidate(base, attempt);
    const taken = await tx.profile.findUnique({ where: { promoCode: code }, select: { id: true } });
    if (!taken) {
      await tx.profile.update({ where: { id: profileId }, data: { promoCode: code } });
      return code;
    }
  }
  throw new Error("Impossible d'attribuer un code promo unique");
}

/**
 * Complète le profil après la première connexion : rôles (jamais ADMIN ici), identité, charte,
 * numéro WhatsApp (non vérifié s'il change), comptes du grand livre, code promo affilié,
 * numéro de retrait = numéro WhatsApp par défaut.
 */
export async function completeProfile(
  profileId: string,
  input: { roles: Role[]; fullName: string; phone: string; city: string | null; birthDate: Date | null },
) {
  const roles = input.roles.filter((r) => r === "SHOP" || r === "AFFILIATE");
  if (roles.length === 0) throw new Error("Aucun rôle choisi");

  try {
    await completeProfileTx(profileId, roles, input);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      JSON.stringify(error.meta ?? {}).includes("phone")
    ) {
      throw new PhoneTakenError();
    }
    throw error;
  }
}

async function completeProfileTx(
  profileId: string,
  roles: Role[],
  input: { fullName: string; phone: string; city: string | null; birthDate: Date | null },
) {
  await db.$transaction(async (tx) => {
    const current = await tx.profile.findUniqueOrThrow({ where: { id: profileId } });
    const owner = await tx.profile.findUnique({ where: { phone: input.phone }, select: { id: true } });
    if (owner && owner.id !== profileId) throw new PhoneTakenError();
    const phoneChanged = current.phone !== input.phone;
    // On conserve un éventuel rôle ADMIN attribué par l'équipe.
    const merged = Array.from(new Set<Role>([...current.roles, ...roles]));
    await tx.profile.update({
      where: { id: profileId },
      data: {
        fullName: input.fullName,
        phone: input.phone,
        phoneVerifiedAt: phoneChanged ? null : current.phoneVerifiedAt,
        city: input.city,
        birthDate: input.birthDate ?? current.birthDate,
        roles: merged,
        charterAcceptedAt: current.charterAcceptedAt ?? new Date(),
        payoutPhone: merged.includes("AFFILIATE")
          ? (current.payoutPhone ?? input.phone)
          : current.payoutPhone,
      },
    });
    await ensureLedgerAccounts(tx, profileId, merged);
    if (merged.includes("AFFILIATE") && !current.promoCode)
      await assignPromoCode(tx, profileId, input.fullName);
  });
}

/** Ajoute un rôle à un profil existant (ex. un affilié qui ouvre aussi une boutique). */
export async function addRole(profileId: string, role: "SHOP" | "AFFILIATE", birthDate?: Date | null) {
  await db.$transaction(async (tx) => {
    const current = await tx.profile.findUniqueOrThrow({ where: { id: profileId } });
    if (current.roles.includes(role)) return;
    const roles = [...current.roles, role];
    await tx.profile.update({
      where: { id: profileId },
      data: {
        roles,
        birthDate: birthDate ?? current.birthDate,
        payoutPhone: role === "AFFILIATE" ? (current.payoutPhone ?? current.phone) : current.payoutPhone,
      },
    });
    await ensureLedgerAccounts(tx, profileId, roles);
    if (role === "AFFILIATE" && !current.promoCode) await assignPromoCode(tx, profileId, current.fullName);
  });
}
