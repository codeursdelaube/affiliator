import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { landingAfterSignIn } from "@/server/sign-in";

const EMAIL_TYPES = new Set<EmailOtpType>(["email", "magiclink", "signup"]);

/**
 * Retour de connexion :
 * - Google (et lien email ouvert dans le même navigateur) : `?code=` échangé contre une session (PKCE) ;
 * - lien email (modèle Supabase personnalisé) : `?token_hash=…&type=email`, valable sur n'importe quel appareil.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const base = env().NEXT_PUBLIC_APP_URL;
  const intent = { next: params.get("next"), role: params.get("role") };
  const via = params.get("via") === "email" ? "lien" : "google";
  const fail = () => NextResponse.redirect(new URL(`/connexion?erreur=${via}`, base));

  if (params.get("error")) {
    console.error("[auth] callback", params.get("error"), params.get("error_code"));
    return fail();
  }

  const supabase = await createSupabaseServerClient();
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type && EMAIL_TYPES.has(type)
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { data: { user: null }, error: null };

  if (error || !data.user) {
    if (error) console.error("[auth] callback", error.code, error.status);
    return fail();
  }
  return NextResponse.redirect(new URL(await landingAfterSignIn(data.user, intent), base));
}
