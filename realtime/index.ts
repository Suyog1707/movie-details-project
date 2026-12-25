import { Redis } from "ioredis";
import { closeDb } from "@/server/db";
import { env } from "@/server/env";
import { loggable } from "@/server/log";
import { removeExpired } from "@/server/services/cleanup";
import { createRealtimeServer } from "./server.ts";

const CLEAN_UP_EVERY_MS = 10 * 60_000;

const settings = env("realtime");
env("ticket");
env("database");
if (settings.ALLOWED_ORIGINS.length === 0) throw new Error("Set ALLOWED_ORIGINS (see .env.example)");

const redis = new Redis(settings.REDIS_URL);
redis.on("error", (error) => console.error("Redis:", error.message));

// The Redis adapter does not handle its own failures. They must not end everybody's party.
process.on("unhandledRejection", (error) => console.error("Unexpected:", loggable(error)));

const server = createRealtimeServer({
  redis,
  allowedOrigins: settings.ALLOWED_ORIGINS,
  maxMembers: settings.PARTY_MAX_MEMBERS,
  maxConnections: settings.REALTIME_MAX_CONNECTIONS,
});
server.http.listen(settings.REALTIME_PORT, () => console.log(`Party server on port ${settings.REALTIME_PORT}`));

const cleanUp = () => removeExpired().catch((error) => console.error("Cleaning up failed:", loggable(error)));
void cleanUp();
const cleanUpTimer = setInterval(cleanUp, CLEAN_UP_EVERY_MS);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    // Clients reconnect to another copy by themselves.
    clearInterval(cleanUpTimer);
    await server.close();
    redis.disconnect();
    await closeDb();
    process.exit(0);
  });
}
