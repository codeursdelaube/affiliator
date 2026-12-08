import type { MetadataRoute } from "next";
import { APP_NAME } from "@/config/settings";
import { t } from "@/lib/i18n/fr";

/** PWA : installable depuis le navigateur (écran d'accueil du téléphone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: t.home.metaDescription,
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f8f5",
    theme_color: "#075e54",
    categories: ["business", "shopping"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
