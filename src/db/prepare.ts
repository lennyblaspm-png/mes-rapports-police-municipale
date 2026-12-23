import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { pool } from "@/db";

const LOCK_ID = 7_205_093;
const ATTEMPTS = 15;

/** Codes Postgres « existe déjà » : tables créées par `drizzle-kit push`. */
function alreadyCreated(error: unknown): boolean {
  const source = error as { code?: string; cause?: { code?: string } };
  return ["42P07", "42710"].includes(source.code ?? source.cause?.code ?? "");
}

async function applyMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    // Un verrou évite que deux instances créent les tables en même temps.
    await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
    try {
      await migrate(drizzle(client), {
        migrationsFolder: path.join(process.cwd(), "drizzle"),
      });
    } catch (error) {
      if (!alreadyCreated(error)) throw error;
    } finally {
      await client.query("select pg_advisory_unlock($1)", [LOCK_ID]);
    }
  } finally {
    client.release();
  }
}

/** Crée ou met à jour les tables au démarrage du serveur. */
export async function prepareDatabase(): Promise<void> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      await applyMigrations();
      return;
    } catch (error) {
      if (attempt === ATTEMPTS) {
        console.error("[db] préparation de la base impossible", error);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}
