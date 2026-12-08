import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Espaces privés, pages client à jeton et redirections de liens : hors des moteurs. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/boutique", "/affilie", "/commande/", "/api/", "/auth/", "/p/", "/connexion", "/bienvenue"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
