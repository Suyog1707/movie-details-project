import mongoose from "mongoose";
import { connectDb } from "@/server/db";

/** Connects to the test database only, and empties the collections a test file uses. */
export async function setupTestDb(...models: { deleteMany: (filter: object) => unknown; createIndexes: () => unknown }[]) {
  await connectDb();
  if (mongoose.connection.name !== "cineverse_test") throw new Error("Not the test database");
  for (const model of models) {
    await model.createIndexes();
    await model.deleteMany({});
  }
}
