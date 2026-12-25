/** Creates or updates the database tables. Safe to run again: npm run db:setup */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL (see .env.example)");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await migrate(drizzle(client), { migrationsFolder: process.env.MIGRATIONS_FOLDER ?? "drizzle" });
const { rows } = await client.query<{ name: string }>("select current_database() as name");
console.log(`Tables are up to date in database "${rows[0]!.name}".`);
await client.end();
