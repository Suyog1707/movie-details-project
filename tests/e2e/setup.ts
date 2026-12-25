import mongoose from "mongoose";
import { e2eEnv } from "./env";

/** Empties the browser-test database. It refuses to touch any other one. */
export default async function setup() {
  const connection = await mongoose.createConnection(e2eEnv.MONGODB_URL).asPromise();
  if (connection.name !== "cineverse_e2e") throw new Error("Not the browser-test database");
  const collections = await connection.db!.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
  await connection.close();
}
