export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SKIP_ENV_VALIDATION === "1") {
    console.warn("[affiliator] Validation des variables d'environnement désactivée (SKIP_ENV_VALIDATION=1).");
    return;
  }
  const { validateEnv } = await import("@/lib/env");
  const env = validateEnv();
  // Hors production : jamais sur la base de production (marqueur posé par scripts/ops/prepare-live.mts).
  if (env.NODE_ENV !== "production") {
    const { isProductionDatabase, PRODUCTION_DB_MESSAGE } = await import("@/lib/database-role");
    if (await isProductionDatabase(env.DATABASE_URL)) throw new Error(PRODUCTION_DB_MESSAGE);
  }
}
