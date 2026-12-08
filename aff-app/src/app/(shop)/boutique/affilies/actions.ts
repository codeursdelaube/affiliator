"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { nextMembershipStatus } from "@/lib/membership";
import { db } from "@/server/db";
import { requireShop } from "@/server/shop/queries";

const schema = z.object({
  membershipId: z.string().min(1).max(40),
  decision: z.enum(["accept", "reject", "exclude", "reinstate"]),
});

/** Décision de la boutique sur un affilié de SON programme. */
export async function decideMembershipAction(fd: FormData) {
  const { shop } = await requireShop();
  const parsed = schema.safeParse({ membershipId: fd.get("membershipId"), decision: fd.get("decision") });
  if (!parsed.success || !shop.program) return;
  const membership = await db.programMembership.findFirst({
    where: { id: parsed.data.membershipId, programId: shop.program.id },
  });
  if (!membership) return;
  const status = nextMembershipStatus(membership.status, parsed.data.decision);
  if (!status) return;
  // Mise à jour conditionnelle : ignorée si le statut a changé entre-temps.
  await db.programMembership.updateMany({
    where: { id: membership.id, status: membership.status },
    data: { status },
  });
  refresh();
}
