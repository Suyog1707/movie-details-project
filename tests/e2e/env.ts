/** Settings for browser tests: fake TMDB, test player and a separate database. */
export const e2eEnv = {
  MONGODB_URL: "mongodb://localhost:27117/cineverse_e2e",
  REDIS_URL: "redis://localhost:6390",
  REALTIME_TICKET_SECRET: "local-dev-only-secret-local-dev-only-secret",
  ADMIN_USERNAMES: "demo_admin",
  TMDB_API_KEY: "mock",
  TMDB_BASE_URL: "http://localhost:4400/3",
  NEXT_PUBLIC_TMDB_IMAGE_URL: "http://localhost:4400/t/p",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3200",
  NEXT_PUBLIC_REALTIME_URL: "http://localhost:4200",
  NEXT_PUBLIC_PLAYER_ORIGIN: "http://localhost:4300",
  ALLOWED_ORIGINS: "http://localhost:3200",
};
