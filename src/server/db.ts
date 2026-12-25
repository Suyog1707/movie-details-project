import { drizzle as direct } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as remote } from "drizzle-orm/pg-proxy";
import { Pool } from "pg";
import { askGateway } from "./db-gateway-client";
import { env } from "./env";
import * as schema from "./schema";

type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

// Kept on globalThis so hot reloads and warm serverless calls share one connection pool.
const store = globalThis as typeof globalThis & { cineverseDb?: { db: Database; pool?: Pool } };

function open() {
  const { DATABASE_URL, DATABASE_GATEWAY_URL, DATABASE_GATEWAY_SECRET } = env("database");
  const config = { schema, casing: "snake_case" } as const;
  if (!DATABASE_URL) {
    return { db: remote(askGateway(DATABASE_GATEWAY_URL!, DATABASE_GATEWAY_SECRET!), config) as Database };
  }
  const pool = new Pool({
    connectionString: DATABASE_URL,
    max: 10,
    connectionTimeoutMillis: 8000,
    statement_timeout: 10_000,
  });
  // Without this, a database restart would crash the whole process.
  pool.on("error", (error) => console.error("Database connection lost:", error.message));
  return { db: direct({ client: pool, ...config }) as Database, pool };
}

/**
 * The database: straight to Postgres, or through the gateway when only that is reachable.
 * Transactions do not work through the gateway, so each change is one statement.
 * Values always travel apart from the SQL text, which is what stops SQL injection.
 */
export function db() {
  store.cineverseDb ??= open();
  return store.cineverseDb.db;
}

export async function closeDb() {
  await store.cineverseDb?.pool?.end();
  store.cineverseDb = undefined;
}
