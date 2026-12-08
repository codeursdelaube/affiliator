import path from "node:path";
import type { NextConfig } from "next";

/** Images servies depuis Supabase Storage (buckets publics) : seules autorisées pour next/image. */
const supabaseHost = (() => {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

/**
 * En-têtes de sécurité sur toutes les réponses. Pas de CSP complète (scripts) : elle imposerait un
 * nonce et rendrait toutes les pages dynamiques ; on bloque l'essentiel (iframes, plugins, <base>).
 * Pas de `form-action` : la connexion Google redirige une action serveur vers un autre domaine.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages client à jeton (?t=) : jamais transmises en Referer.
      { source: "/commande/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  partialPrefetching: true,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  experimental: {
    // Photos produit (déjà redimensionnées dans le navigateur) : 6 × ~2 Mo max.
    serverActions: { bodySizeLimit: "13mb" },
    proxyClientMaxBodySize: "13mb",
  },
  turbopack: {
    // Racine explicite : un package-lock.json traîne dans le dossier utilisateur.
    root: path.resolve(process.cwd()),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
