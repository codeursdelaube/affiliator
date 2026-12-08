import { defineConfig } from "vitest/config";
import base from "./vitest.config.mjs";

/**
 * Tests d'intégration : service des commandes et grand livre contre une VRAIE base (celle de
 * DATABASE_URL). Ils créent des commandes de test dans la base de dev : ne jamais les lancer en
 * production. `npm run test:integration` (charge .env.local).
 */
export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["tests/integration/**/*.test.ts"],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    globalSetup: ["./tests/integration/guard.ts"],
  },
});
