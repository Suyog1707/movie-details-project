import { defineConfig, devices } from "@playwright/test";
import { e2eEnv, e2eSiteEnv } from "./tests/e2e/env.ts";

const server = (command: string, url: string, env = e2eEnv) => ({
  command,
  url,
  env,
  reuseExistingServer: true,
  timeout: 60_000,
});

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  // The tests share one database and one library of titles.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    channel: "chrome",
    baseURL: e2eEnv.NEXT_PUBLIC_SITE_URL,
    trace: "retain-on-failure",
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
  },
  webServer: [
    server("npm run mock:tmdb", "http://localhost:4400/3/genre/movie/list"),
    server("npm run mock:player", "http://localhost:4300/movie/1"),
    server("npm run realtime", "http://localhost:4200/health"),
    server("npm run gateway", "http://localhost:4250/health"),
    server("npm run start", "http://localhost:3200/login", e2eSiteEnv),
  ],
});
