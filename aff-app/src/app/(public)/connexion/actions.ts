"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { isSupportedE164, toE164 } from "@/lib/phone";
import { homeForRoles, isProfileComplete, safeNext } from "@/lib/profile-rules";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db } from "@/server/db";
import { clientFingerprint } from "@/server/fingerprint";
import { LIMITS, rateLimit } from "@/server/rate-limit";

export type SendCodeState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "sent"; phone: string; sentAt: number };

const sendSchema = z.object({
  country: z.string().length(2),
  phone: z.string().trim().min(6).max(32),
});

/** Supabase → message clair en français (sans fuite de détails techniques). */
function authErrorMessage(code: string | undefined, status: number | undefined): string {
  const e = t.auth.errors;
  switch (code) {
    case "phone_provider_disabled":
    case "sms_provider_disabled":
      return e.providerDisabled;
    case "over_sms_send_rate_limit":
    case "over_request_rate_limit":
      return e.tooMany;
    case "sms_send_failed":
    case "validation_failed":
      return e.smsFailed;
    case "otp_expired":
    case "invalid_credentials":
      return e.wrongCode;
    default:
      return status === 429 ? e.tooMany : e.generic;
  }
}

export async function sendCodeAction(_prev: SendCodeState, formData: FormData): Promise<SendCodeState> {
  const parsed = sendSchema.safeParse({ country: formData.get("country"), phone: formData.get("phone") });
  const phone = parsed.success ? toE164(parsed.data.country, parsed.data.phone) : null;
  if (!phone) return { status: "error", message: t.auth.errors.invalidPhone };

  const [perPhone, perClient] = [LIMITS.otpPerPhone, LIMITS.otpPerClient];
  const fingerprint = await clientFingerprint();
  const allowed =
    (await rateLimit(`otp:${phone}`, perPhone[0], perPhone[1])) &&
    (await rateLimit(`otp-client:${fingerprint}`, perClient[0], perClient[1]));
  if (!allowed) return { status: "error", message: t.auth.errors.tooMany };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: "sms" } });
  if (error) {
    console.error("[auth] signInWithOtp", error.code, error.status);
    return { status: "error", message: authErrorMessage(error.code, error.status) };
  }
  return { status: "sent", phone, sentAt: Date.now() };
}

export type VerifyCodeState = { status: "idle" } | { status: "error"; message: string };

const verifySchema = z.object({
  phone: z.string().refine(isSupportedE164),
  code: z.string().regex(/^\d{6}$/),
  next: z.string().max(200).optional(),
  role: z.enum(["affilie", "boutique"]).optional(),
});

export async function verifyCodeAction(_prev: VerifyCodeState, formData: FormData): Promise<VerifyCodeState> {
  const parsed = verifySchema.safeParse({
    phone: formData.get("phone"),
    code: formData.get("code"),
    next: formData.get("next") || undefined,
    role: formData.get("role") || undefined,
  });
  if (!parsed.success) return { status: "error", message: t.auth.errors.invalidCode };
  const { phone, code, next, role } = parsed.data;

  const [limit, windowSeconds] = LIMITS.verifyPerPhone;
  if (!(await rateLimit(`verify:${phone}`, limit, windowSeconds))) {
    return { status: "error", message: t.auth.errors.tooMany };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
  if (error || !data.user) {
    return { status: "error", message: authErrorMessage(error?.code ?? "otp_expired", error?.status) };
  }

  // Le trigger SQL crée le profil à l'inscription ; filet de sécurité s'il manque.
  const profile =
    (await db.profile.findUnique({ where: { id: data.user.id } })) ??
    (await db.profile.create({ data: { id: data.user.id, phone, fullName: "", roles: [] } }));

  if (profile.status !== "ACTIVE") {
    await supabase.auth.signOut();
    return { status: "error", message: t.auth.suspended };
  }

  if (!isProfileComplete(profile)) redirect(role ? `/bienvenue?role=${role}` : "/bienvenue");
  redirect(safeNext(next) ?? homeForRoles(profile.roles));
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}
