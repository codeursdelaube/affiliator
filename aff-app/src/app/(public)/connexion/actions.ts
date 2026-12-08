"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clientFingerprint } from "@/server/fingerprint";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { authCallbackUrl, landingAfterSignIn } from "@/server/sign-in";

/** Supabase → message clair en français (sans fuite de détails techniques). */
function authErrorMessage(code: string | undefined, status: number | undefined): string {
  const e = t.auth.errors;
  switch (code) {
    case "email_provider_disabled":
    case "provider_disabled":
      return e.providerDisabled;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return e.tooMany;
    case "email_address_invalid":
      return e.invalidEmail;
    case "email_address_not_authorized":
    case "validation_failed":
      return e.emailFailed;
    case "otp_expired":
    case "invalid_credentials":
      return e.wrongCode;
    default:
      return status === 429 ? e.tooMany : e.generic;
  }
}

const intentSchema = {
  next: z.string().max(200).optional(),
  role: z.enum(["affilie", "boutique"]).optional(),
};
const field = (formData: FormData, key: string) => formData.get(key) || undefined;

/** Connexion Google : Supabase renvoie l'adresse d'autorisation, le retour arrive sur /auth/callback. */
export async function googleSignInAction(formData: FormData) {
  const parsed = z
    .object(intentSchema)
    .safeParse({ next: field(formData, "next"), role: field(formData, "role") });
  const intent = parsed.success ? parsed.data : {};

  const [limit, windowSeconds] = LIMITS.oauthPerClient;
  if (!(await rateLimit(`oauth-client:${await clientFingerprint()}`, limit, windowSeconds))) {
    redirect("/connexion?erreur=trop");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: authCallbackUrl("google", intent),
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) {
    console.error("[auth] signInWithOAuth", error?.code, error?.status);
    redirect("/connexion?erreur=google");
  }
  redirect(data.url);
}

export type SendCodeState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "sent"; email: string; sentAt: number };

const sendSchema = z.object({ email: z.email().max(254), ...intentSchema });

/** Envoie l'email de connexion (code + lien). Crée le compte Supabase s'il n'existe pas. */
export async function sendEmailCodeAction(_prev: SendCodeState, formData: FormData): Promise<SendCodeState> {
  const parsed = sendSchema.safeParse({
    email: String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
    next: field(formData, "next"),
    role: field(formData, "role"),
  });
  if (!parsed.success) return { status: "error", message: t.auth.errors.invalidEmail };
  const { email, ...intent } = parsed.data;

  const [perEmail, perClient] = [LIMITS.otpPerEmail, LIMITS.otpPerClient];
  const fingerprint = await clientFingerprint();
  const allowed =
    (await rateLimit(`otp-email:${email}`, perEmail[0], perEmail[1])) &&
    (await rateLimit(`otp-client:${fingerprint}`, perClient[0], perClient[1]));
  if (!allowed) return { status: "error", message: t.auth.errors.tooMany };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: authCallbackUrl("email", intent) },
  });
  if (error) {
    console.error("[auth] signInWithOtp", error.code, error.status);
    return { status: "error", message: authErrorMessage(error.code, error.status) };
  }
  return { status: "sent", email, sentAt: Date.now() };
}

export type VerifyCodeState = { status: "idle" } | { status: "error"; message: string };

// Longueur du code réglable dans Supabase (6 par défaut, jusqu'à 10).
const verifySchema = z.object({ email: z.email(), code: z.string().regex(/^\d{6,10}$/), ...intentSchema });

export async function verifyEmailCodeAction(
  _prev: VerifyCodeState,
  formData: FormData,
): Promise<VerifyCodeState> {
  const parsed = verifySchema.safeParse({
    email: formData.get("email"),
    code: String(formData.get("code") ?? "").replace(/\s/g, ""),
    next: field(formData, "next"),
    role: field(formData, "role"),
  });
  if (!parsed.success) return { status: "error", message: t.auth.errors.invalidCode };
  const { email, code, ...intent } = parsed.data;

  const [limit, windowSeconds] = LIMITS.verifyPerEmail;
  if (!(await rateLimit(`verify-email:${email}`, limit, windowSeconds))) {
    return { status: "error", message: t.auth.errors.tooMany };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error || !data.user) {
    return { status: "error", message: authErrorMessage(error?.code ?? "otp_expired", error?.status) };
  }
  redirect(await landingAfterSignIn(data.user, intent));
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}
