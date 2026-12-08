import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Sous Windows, un lecteur en minuscule (« c:\ » transmis par l'éditeur) fait charger Vitest
 * deux fois (« failed to find the current suite »). On normalise la racine en « C:\ ».
 */
const fromHere = (p: string) =>
  fileURLToPath(new URL(p, import.meta.url)).replace(/^([a-z]):/, (_, d: string) => `${d.toUpperCase()}:`);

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
