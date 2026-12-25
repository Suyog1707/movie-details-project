/** Settings for browser tests: fake TMDB, test player and a separate database. */
export const e2eEnv = {
  DATABASE_URL: "postgres://cineverse:cineverse@localhost:5434/cineverse_e2e",
  DATABASE_GATEWAY_SECRET: "local-dev-only-gateway-local-dev-only-gateway",
  REDIS_URL: "redis://localhost:6390",
  REALTIME_TICKET_SECRET: "local-dev-only-secret-local-dev-only-secret",
  ADMIN_USERNAMES: "demo_admin,watch_admin",
  TMDB_API_KEY: "mock",
  TMDB_BASE_URL: "http://localhost:4400/3",
  NEXT_PUBLIC_TMDB_IMAGE_URL: "http://localhost:4400/t/p",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3200",
  NEXT_PUBLIC_REALTIME_URL: "http://localhost:4200",
  NEXT_PUBLIC_PLAYER_ORIGIN: "http://localhost:4300",
  ALLOWED_ORIGINS: "http://localhost:3200",
};

/** As in production, the website reaches the database only through the gateway. */
export const e2eSiteEnv = {
  ...e2eEnv,
  DATABASE_URL: "",
  DATABASE_GATEWAY_URL: "http://localhost:4250",
};
