import { Pool } from "pg";
import { env } from "@/server/env";
import { createGateway } from "./server.ts";

const { DATABASE_URL, DATABASE_GATEWAY_SECRET, GATEWAY_PORT } = env("gateway");

const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 20,
  connectionTimeoutMillis: 5000,
  statement_timeout: 8000,
});
pool.on("error", (error) => console.error("Database connection lost:", error.message));

const server = createGateway({ pool, secret: DATABASE_GATEWAY_SECRET });
server.listen(GATEWAY_PORT, () => console.log(`Database gateway on port ${GATEWAY_PORT}`));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => void pool.end().then(() => process.exit(0)));
    server.closeIdleConnections();
  });
}
