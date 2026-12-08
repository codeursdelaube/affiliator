export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SKIP_ENV_VALIDATION === "1") {
    console.warn("[affiliator] Validation des variables d'environnement désactivée (SKIP_ENV_VALIDATION=1).");
    return;
  }
  const { validateEnv } = await import("@/lib/env");
  validateEnv();
}
