import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Sous Windows, un lecteur en minuscule (« c:\ » transmis par l'éditeur) fait charger Vitest
 * deux fois (« failed to find the current suite »). On normalise la racine en « C:\ ».
 */
const upperDrive = (p: string) => p.replace(/^([a-z]):/, (_, d: string) => `${d.toUpperCase()}:`);
// Voir scripts/vitest.mjs : passer par `npm run test` sous Windows.

const fromHere = (p: string) =>
  upperDrive(fileURLToPath(new URL(p, import.meta.url)));

export default defineConfig({
  root: fromHere("./"),
  resolve: {
    alias: { "@": fromHere("./src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
    // `server-only` lève une erreur hors de Next : on le neutralise dans les tests.
    alias: { "server-only": fromHere("./tests/stubs/server-only.ts") },
  },
});
