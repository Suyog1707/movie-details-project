import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const ALLOWED = /^cineverse_(test|e2e|load)$/;

async function connected<T>(connectionString: string, work: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Creates a test database when needed, updates its tables and empties them. Never touches another one. */
export async function prepareTestDatabase(address: string) {
  const url = new URL(address);
  const name = url.pathname.slice(1);
  if (!ALLOWED.test(name) || !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error(`${name} on ${url.hostname} is not a local test database`);
  }
  const main = new URL(url);
  main.pathname = "/cineverse";
  await connected(main.href, async (client) => {
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (!rowCount) await client.query(`create database ${name}`);
  });
  await connected(address, async (client) => {
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    const { rows } = await client.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
    await client.query(`truncate ${rows.map(({ tablename }) => `"${tablename}"`).join(", ")}`);
  });
}
