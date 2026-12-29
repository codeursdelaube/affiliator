"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { initialMembershipStatus } from "@/lib/affiliate";
import { countryOfPhone } from "@/lib/phone";
import { canWithdrawByAge } from "@/lib/profile-rules";
import { requireRole } from "@/server/auth";
import { ensureAffiliateLink, shareableProductWhere } from "@/server/affiliate/queries";
import { db } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";

const schema = z.object({ productId: z.string().min(1).max(40) });

/**
 * Rejoindre le programme de la boutique d'un produit du catalogue.
 * Programme ouvert ⇒ accepté tout de suite et lien créé ; sur approbation ⇒ demande en attente.
 * Une adhésion existante (refusée, exclue, en attente) n'est jamais modifiée ici.
 */
export async function joinProgramAction(fd: FormData) {
  const profile = await requireRole("AFFILIATE");
  // Mineur confirmé (< 18 ans) : partage et adhésion bloqués côté serveur.
  if (profile.birthDate && !canWithdrawByAge(profile.birthDate)) return;
  const parsed = schema.safeParse({ productId: fd.get("productId") });
  if (!parsed.success) return;
  const { productId } = parsed.data;

  if (!(await rateLimit(`join:${profile.id}`, 30, 60 * 60))) return;

  const country = countryOfPhone(profile.phone);
  const product = await db.product.findFirst({
    where: { id: productId, ...shareableProductWhere(profile.id, true, country.dial) },
    select: { shop: { select: { program: { select: { id: true, requiresApproval: true } } } } },
  });
  const program = product?.shop.program;
  if (!program) return;

  const status = initialMembershipStatus(program.requiresApproval);
  try {
    await db.programMembership.create({ data: { programId: program.id, affiliateId: profile.id, status } });
  } catch (error) {
    // Déjà membre (double clic, autre onglet) : on garde l'adhésion existante.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }

  const membership = await db.programMembership.findUnique({
    where: { programId_affiliateId: { programId: program.id, affiliateId: profile.id } },
    select: { status: true },
  });
  if (membership?.status === "ACCEPTED") {
    await ensureAffiliateLink(profile.id, productId);
    redirect(`/affilie/catalogue/${productId}`);
  }
  refresh();
}
