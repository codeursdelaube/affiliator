import "server-only";
import { z } from "zod";

/**
 * Variables d'environnement côté serveur, validées au démarrage (voir src/instrumentation.ts).
 * L'application refuse de démarrer si une variable obligatoire manque.
 * Échappatoire réservée au lint/CI sans secrets : SKIP_ENV_VALIDATION=1.
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  NEXT_PUBLIC_APP_URL: z.url(),
  APP_CURRENCY: z.literal("XOF"),

  // Supabase : clés au nouveau format (publishable / secret), uniquement côté serveur.
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),

  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1),

  // TODO(phase 7) : rendre SASPAY_SECRET_KEY et SASPAY_WEBHOOK_SECRET obligatoires
  // dès que le client SasPay est branché (le module saspay les exige déjà à l'usage).
  SASPAY_API_BASE_URL: z.url().default("https://sandbox-api.saspay.me"),
  SASPAY_SECRET_KEY: z.string().min(1).optional(),
  SASPAY_WEBHOOK_SECRET: z.string().min(1).optional(),
  // Proxy HTTP à IP fixe pour les versements (IP en liste blanche chez SasPay) :
  // FIXIE_URL est posé par l'intégration Vercel de Fixie ; SASPAY_PROXY_URL, s'il existe, a priorité.
  SASPAY_PROXY_URL: z.url().optional(),
  FIXIE_URL: z.url().optional(),

  // SMS de vérification du numéro de retrait (Brevo). Sans clé : code affiché dans les logs en dev,
  // vérification impossible en production.
  BREVO_API_KEY: z.string().min(1).optional(),
  BREVO_SMS_SENDER: z
    .string()
    .regex(/^[A-Za-z0-9 ]{1,11}$/, "11 caractères alphanumériques maximum")
    .default("Affiliator"),

  // Vérification du numéro par WhatsApp (API Cloud de Meta) : l'affilié ENVOIE son code depuis son
  // numéro (messages reçus gratuits). Tout est facultatif : sans ces clés, validation par un admin.
  WHATSAPP_VERIFY_TOKEN: z.string().min(16).optional(), // choisi par nous, saisi dans Meta (abonnement webhook)
  WHATSAPP_APP_SECRET: z.string().min(1).optional(), // « Clé secrète » de l'app Meta : signature des webhooks
  WHATSAPP_BUSINESS_NUMBER: z
    .string()
    .regex(/^\+\d{8,15}$/, "format E.164, ex. +22890000000")
    .optional(), // numéro WhatsApp d'Affiliator (destinataire du code)
  WHATSAPP_ACCESS_TOKEN: z.string().min(1).optional(), // facultatif : réponse « numéro vérifié »
  WHATSAPP_PHONE_NUMBER_ID: z.string().regex(/^\d+$/).optional(),

  // Notifications Web Push (PWA) : facultatif tant que les clés VAPID ne sont pas posées.
  VAPID_PUBLIC_KEY: z.string().min(20).optional(),
  VAPID_PRIVATE_KEY: z.string().min(20).optional(),
  VAPID_SUBJECT: z.string().min(5).default("https://affiliator.codorah.com"),

  CRON_SECRET: z.string().min(16),
  FINGERPRINT_SALT: z.string().min(16),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function validateEnv(): ServerEnv {
  // Une variable vide (« CLE= ») compte comme absente.
  const raw = Object.fromEntries(
    Object.entries(process.env).filter(([, value]) => value !== undefined && value !== ""),
  );
  const parsed = serverSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Variables d'environnement invalides ou manquantes :\n${details}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV !== "production" && !env.SASPAY_API_BASE_URL.includes("sandbox")) {
    throw new Error(
      "SASPAY_API_BASE_URL doit pointer vers la sandbox SasPay hors production : l'hôte de production traite toute requête comme réelle.",
    );
  }
  // Clé et hôte du même mode : sk_live_ ⇒ API réelle, sk_test_ ⇒ sandbox (sinon chaque appel échoue).
  const key = env.SASPAY_SECRET_KEY;
  const sandbox = env.SASPAY_API_BASE_URL.includes("sandbox");
  if (key && ((key.startsWith("sk_live_") && sandbox) || (key.startsWith("sk_test_") && !sandbox))) {
    throw new Error(
      "SASPAY_SECRET_KEY et SASPAY_API_BASE_URL ne sont pas du même mode : sk_live_ avec https://api.saspay.me, sk_test_ avec la sandbox.",
    );
  }
  return env;
}

/** Accès typé aux variables (validées une fois, puis mises en cache). */
export function env(): ServerEnv {
  cached ??= validateEnv();
  return cached;
}
