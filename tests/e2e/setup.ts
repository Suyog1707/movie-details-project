import { prepareTestDatabase } from "../../tools/test-database.ts";
import { e2eEnv } from "./env";

export default function setup() {
  return prepareTestDatabase(e2eEnv.DATABASE_URL);
}
