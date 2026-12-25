import { prepareTestDatabase } from "../../tools/test-database.ts";

export const TEST_DATABASE_URL = "postgres://cineverse:cineverse@localhost:5434/cineverse_test";

/** Runs once, before all integration tests. */
export default function setup() {
  return prepareTestDatabase(TEST_DATABASE_URL);
}
