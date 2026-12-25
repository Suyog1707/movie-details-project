import mongoose from "mongoose";
import { env } from "./env";

// Kept on globalThis so hot reloads and warm serverless calls share one connection pool.
const store = globalThis as typeof globalThis & { mongoReady?: Promise<typeof mongoose> };

export function connectDb() {
  store.mongoReady ??= mongoose
    .connect(env("database").MONGODB_URL, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      // Indexes are created by `npm run db:setup`, not on every cold start.
      autoIndex: false,
    })
    .catch((error) => {
      store.mongoReady = undefined;
      throw error;
    });
  return store.mongoReady;
}
