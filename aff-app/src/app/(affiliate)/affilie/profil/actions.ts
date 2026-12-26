"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { toE164 } from "@/lib/phone";
import { requireProfile, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { addRole } from "@/server/profiles";

export type FormState = { status: "idle" | "ok" | "error"; message?: string };

const identitySchema = z.object({
  fullName: z.string().trim().min(2, "Indique ton nom.").max(80),
  city: z.string().trim().max(80).optional(),
});

export async function updateIdentityAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  const parsed = identitySchema.safeParse({
    fullName: formData.get("fullName"),
    city: formData.get("city") || undefined,
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  await db.profile.update({
    where: { id: profile.id },
    data: { fullName: parsed.data.fullName, city: parsed.data.city || null },
  });
  refresh();
  return { status: "ok", message: t.profile.saved };
}

const payoutSchema = z.object({ country: z.string().length(2), phone: z.string().trim().min(6).max(32) });

/** Changement du numéro de retrait : à revérifier par SMS, retraits bloqués 48 h (vérifié au retrait). */
export async function updatePayoutPhoneAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireRole("AFFILIATE");
  const parsed = payoutSchema.safeParse({ country: formData.get("country"), phone: formData.get("phone") });
  const phone = parsed.success ? toE164(parsed.data.country, parsed.data.phone) : null;
  if (!phone) return { status: "error", message: t.auth.errors.invalidPhone };
  if (phone === profile.payoutPhone) return { status: "ok" };
  const now = new Date();
  await db.$transaction([
    // Invalide tout code SMS/WhatsApp encore actif sur l'ancien numéro (évite la réutilisation).
    db.phoneCode.updateMany({ where: { profileId: profile.id, consumedAt: null }, data: { consumedAt: now } }),
    db.profile.update({
      where: { id: profile.id },
      // Nouveau numéro : à revérifier, et retraits bloqués 48 h.
      data: { payoutPhone: phone, payoutPhoneChangedAt: now, payoutPhoneVerifiedAt: null },
    }),
  ]);
  refresh();
  return { status: "ok", message: t.profile.payoutSaved };
}

export async function addShopRoleAction() {
  const profile = await requireProfile();
  await addRole(profile.id, "SHOP");
  redirect("/boutique");
}

const becomeAffiliateSchema = z.object({
  birthDate: z
    .string()
    .min(1, t.welcome.birthRequired)
    .transform((v) => new Date(`${v}T00:00:00Z`))
    .refine((d) => !Number.isNaN(d.getTime()) && d < new Date() && d.getUTCFullYear() > 1900, {
      message: "Date de naissance invalide.",
    }),
});

export async function becomeAffiliateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  const parsed = becomeAffiliateSchema.safeParse({ birthDate: formData.get("birthDate") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  await addRole(profile.id, "AFFILIATE", parsed.data.birthDate);
  redirect("/affilie");
}
