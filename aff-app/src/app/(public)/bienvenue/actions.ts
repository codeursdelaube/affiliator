"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { homeForRoles } from "@/lib/profile-rules";
import { requireSession } from "@/server/auth";
import { completeProfile } from "@/server/profiles";

export type WelcomeState = {
  status: "idle" | "error";
  errors?: Partial<Record<"roles" | "fullName" | "city" | "birthDate" | "charter" | "form", string>>;
};

const today = () => new Date();

const schema = z
  .object({
    roles: z.array(z.enum(["SHOP", "AFFILIATE"])).min(1, t.welcome.rolesError),
    fullName: z.string().trim().min(2, "Indique ton nom.").max(80),
    city: z.string().trim().max(80).optional(),
    birthDate: z
      .string()
      .optional()
      .transform((v) => (v ? new Date(`${v}T00:00:00Z`) : null))
      .refine((d) => d === null || (!Number.isNaN(d.getTime()) && d < today() && d.getUTCFullYear() > 1900), {
        message: "Date de naissance invalide.",
      }),
    charter: z.literal("on", { message: t.welcome.charterRequired }),
  })
  .refine((v) => !v.roles.includes("AFFILIATE") || v.birthDate !== null, {
    path: ["birthDate"],
    message: t.welcome.birthRequired,
  });

export async function completeProfileAction(_prev: WelcomeState, formData: FormData): Promise<WelcomeState> {
  const profile = await requireSession();
  const parsed = schema.safeParse({
    roles: formData.getAll("roles"),
    fullName: formData.get("fullName"),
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

  const { roles, fullName, city, birthDate } = parsed.data;
  await completeProfile(profile.id, { roles, fullName, city: city || null, birthDate });
  redirect(homeForRoles(roles));
}
