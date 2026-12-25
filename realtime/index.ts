import { Redis } from "ioredis";
import mongoose from "mongoose";
import { connectDb } from "@/server/db";
import { env } from "@/server/env";
import { createRealtimeServer } from "./server.ts";

const settings = env("realtime");
env("ticket");
if (settings.ALLOWED_ORIGINS.length === 0) throw new Error("Set ALLOWED_ORIGINS (see .env.example)");

const redis = new Redis(settings.REDIS_URL);
redis.on("error", (error) => console.error("Redis:", error.message));
await connectDb();

const server = createRealtimeServer({
  redis,
  allowedOrigins: settings.ALLOWED_ORIGINS,
  maxMembers: settings.PARTY_MAX_MEMBERS,
});
server.http.listen(settings.REALTIME_PORT, () => console.log(`Party server on port ${settings.REALTIME_PORT}`));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    // Clients reconnect to another copy by themselves.
    await server.close();
    redis.disconnect();
    await mongoose.disconnect();
    process.exit(0);
  });
}
