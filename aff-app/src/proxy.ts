import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (ex-middleware) : rafraîchit la session Supabase et renvoie vers /connexion
 * les visiteurs non connectés des espaces protégés. Le rôle est vérifié côté serveur
 * dans chaque page et chaque Server Action (src/server/auth.ts) : ceci n'est qu'un premier filtre.
 * Pas de `server-only` ici : on lit process.env directement.
 */
const PROTECTED = /^\/(boutique|affilie|admin|bienvenue)(\/|$)/;

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [h, v] of Object.entries(headers ?? {})) response.headers.set(h, v);
      },
    },
  });

  // getClaims vérifie le JWT (et le rafraîchit si besoin) : ne rien mettre entre la création et cet appel.
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;

  if (!data?.claims && PROTECTED.test(pathname)) {
    const login = request.nextUrl.clone();
    login.pathname = "/connexion";
    login.search = pathname === "/bienvenue" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(login);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/boutique/:path*", "/affilie/:path*", "/admin/:path*", "/bienvenue", "/connexion"],
};
