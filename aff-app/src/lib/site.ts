import { APP_DOMAIN } from "@/config/settings";

/** URL publique du site (sans « / » final), pour robots, sitemap et manifeste. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? `https://${APP_DOMAIN}`).replace(/\/$/, "");
