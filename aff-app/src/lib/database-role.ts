import { Client } from "pg";

/**
 * Marqueur posé dans la base de PRODUCTION (table Setting, clé `databaseRole`) par
 * scripts/ops/prepare-live.mts. Le serveur de dev, le seed et les tests d'intégration refusent
 * de tourner sur une base marquée : ils y écriraient de fausses commandes et du faux argent.
 */
export const DATABASE_ROLE_KEY = "databaseRole";
export const PRODUCTION_ROLE = "production";

export async function isProductionDatabase(connectionString: string): Promise<boolean> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rows } = await client.query<{ value: unknown }>('SELECT value FROM "Setting" WHERE key = $1', [
      DATABASE_ROLE_KEY,
    ]);
    return rows[0]?.value === PRODUCTION_ROLE;
  } finally {
    await client.end();
  }
}

export const PRODUCTION_DB_MESSAGE =
  "Cette base est celle de PRODUCTION (argent réel). Le dev, le seed et les tests d'intégration doivent " +
  "utiliser la base de dev : mets ses URL dans DATABASE_URL / DIRECT_URL de .env.local (voir README, « Base de dev »).";
