import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { TEST_DATABASE_URL } from "./tests/integration/setup.ts";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: "tests/integration/setup.ts",
          testTimeout: 20_000,
          hookTimeout: 20_000,
          env: {
            DATABASE_URL: TEST_DATABASE_URL,
            REDIS_URL: "redis://localhost:6390/1",
            REALTIME_TICKET_SECRET: "test-only-secret-test-only-secret-0000",
            ALLOWED_ORIGINS: "http://localhost:3200",
            ADMIN_USERNAMES: "test_admin",
            TMDB_API_KEY: "test",
          },
        },
      },
    ],
  },
});
