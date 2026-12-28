import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { landingAfterSignIn } from "@/server/sign-in";

const EMAIL_TYPES = new Set<EmailOtpType>(["email", "magiclink", "signup"]);

/**
 * Retour de connexion :
 * - Google (et lien email ouvert dans le même navigateur) : `?code=` échangé contre une session (PKCE) ;
 * - lien email (modèle Supabase personnalisé) : `?token_hash=…&type=email`, valable sur n'importe quel appareil.
 *
 * Les cookies Supabase sont recopiés explicitement sur la réponse `NextResponse.redirect`
 * pour garantir leur persistance sur tous les navigateurs mobiles (iOS Safari, Chrome, etc.).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const { NEXT_PUBLIC_APP_URL: base, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = env();
  const intent = { next: params.get("next"), role: params.get("role") };
  const via = params.get("via") === "email" ? "lien" : "google";

  const cookiesToWrite: { name: string; value: string; options: CookieOptions }[] = [];
  const redirectWithCookies = (targetPath: string) => {
    const response = NextResponse.redirect(new URL(targetPath, base));
    for (const { name, value, options } of cookiesToWrite) {
      response.cookies.set(name, value, options);
    }
    return response;
  };
  const fail = () => redirectWithCookies(`/connexion?erreur=${via}`);

  if (params.get("error")) {
    console.error("[auth] callback", params.get("error"), params.get("error_code"));
    return fail();
  }

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToWrite.push(...cookiesToSet);
      },
    },
  });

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

  return redirectWithCookies(await landingAfterSignIn(data.user, intent));
}
