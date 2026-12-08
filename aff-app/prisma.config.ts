import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Même ordre de priorité que Next.js : .env.local puis .env
config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --conditions=react-server prisma/seed.ts",
  },
  datasource: {
    // Les migrations passent par l'URL DIRECTE (pas le pooler en mode transaction).
    url: process.env.DIRECT_URL ?? "",
  },
});
