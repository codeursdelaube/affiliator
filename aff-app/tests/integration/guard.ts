import { isProductionDatabase, PRODUCTION_DB_MESSAGE } from "../../src/lib/database-role";

/** Les tests d'intégration créent des commandes et des écritures : jamais sur la base de production. */
export default async function guard() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquante (.env.local).");
  if (await isProductionDatabase(url)) throw new Error(PRODUCTION_DB_MESSAGE);
}
