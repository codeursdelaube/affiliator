"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { toE164 } from "@/lib/phone";
import { canWithdrawByAge, homeForRoles } from "@/lib/profile-rules";
import { requireSession } from "@/server/auth";
import { completeProfile, PhoneTakenError } from "@/server/profiles";

export type WelcomeState = {
  status: "idle" | "error";
  errors?: Partial<
    Record<"roles" | "fullName" | "phone" | "city" | "birthDate" | "charter" | "form", string>
  >;
};

const today = () => new Date();

const schema = z
  .object({
    roles: z.array(z.enum(["SHOP", "AFFILIATE"])).min(1, t.welcome.rolesError),
    fullName: z.string().trim().min(2, "Indique ton nom.").max(80),
    country: z.string().length(2),
    phone: z.string().trim().max(32),
    city: z.string().trim().max(80).optional(),
    birthDate: z
      .string()
      .min(1, "Indique ta date de naissance.")
      .transform((v) => new Date(`${v}T00:00:00Z`))
      .refine((d) => !Number.isNaN(d.getTime()) && d < today() && d.getUTCFullYear() > 1900, {
        message: "Date de naissance invalide.",
      }),
    charter: z.literal("on", { message: t.welcome.charterRequired }),
  })
  .transform((v, ctx) => {
    const e164 = toE164(v.country, v.phone);
    if (!e164) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: t.auth.errors.invalidPhone });
      return z.NEVER;
    }
    return { ...v, phone: e164 };
  })
  .refine((v) => canWithdrawByAge(v.birthDate), {
    path: ["birthDate"],
    message: "Il faut avoir au moins 18 ans pour utiliser Affiliator (boutique ou affilié).",
  });

export async function completeProfileAction(_prev: WelcomeState, formData: FormData): Promise<WelcomeState> {
  const profile = await requireSession();
  const rawRoles = Array.from(new Set(formData.getAll("roles").map(String).filter(Boolean)));
  const parsed = schema.safeParse({
    roles: rawRoles,
    fullName: formData.get("fullName"),
    country: formData.get("country"),
    phone: formData.get("phone") ?? "",
    city: formData.get("city") || undefined,
    birthDate: formData.get("birthDate") || undefined,
    charter: formData.get("charter") ?? undefined,
  });
  if (!parsed.success) {
    const errors: WelcomeState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form") as keyof NonNullable<WelcomeState["errors"]>;
      errors[key] ??= issue.message;
    }
    return { status: "error", errors };
  }

  const { roles, fullName, phone, city, birthDate } = parsed.data;
  try {
    await completeProfile(profile.id, { roles, fullName, phone, city: city || null, birthDate });
  } catch (error) {
    if (error instanceof PhoneTakenError) return { status: "error", errors: { phone: t.welcome.phoneTaken } };
    throw error;
  }
  redirect(homeForRoles(roles));
}
