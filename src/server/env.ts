import { z } from "zod";

const list = z
  .string()
  .default("")
  .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean));

const postgres = z.string().regex(/^postgres(ql)?:\/\//, "must start with postgres://");

const schemas = {
  database: z
    .object({
      DATABASE_URL: postgres.optional(),
      DATABASE_GATEWAY_URL: z.url().optional(),
      DATABASE_GATEWAY_SECRET: z.string().min(32).optional(),
    })
    .refine((value) => value.DATABASE_URL || (value.DATABASE_GATEWAY_URL && value.DATABASE_GATEWAY_SECRET), {
      path: ["DATABASE_URL"],
      message: "set it, or set DATABASE_GATEWAY_URL and DATABASE_GATEWAY_SECRET",
    }),
  gateway: z.object({
    DATABASE_URL: postgres,
    DATABASE_GATEWAY_SECRET: z.string().min(32),
    GATEWAY_PORT: z.coerce.number().int().positive().default(4250),
  }),
  tmdb: z.object({
    TMDB_API_KEY: z.string().min(1),
    TMDB_BASE_URL: z.url().default("https://api.themoviedb.org/3"),
  }),
  anilist: z.object({ ANILIST_API_URL: z.url().default("https://graphql.anilist.co") }),
  ticket: z.object({ REALTIME_TICKET_SECRET: z.string().min(32) }),
  admin: z.object({ ADMIN_USERNAMES: list }),
  realtime: z.object({
    REDIS_URL: z.string().min(1),
    ALLOWED_ORIGINS: list,
    REALTIME_PORT: z.coerce.number().int().positive().default(4200),
    REALTIME_MAX_CONNECTIONS: z.coerce.number().int().positive().default(5000),
    PARTY_MAX_MEMBERS: z.coerce.number().int().min(2).max(500).default(50),
  }),
};

type Schemas = typeof schemas;
const cache = new Map<string, unknown>();

/** Reads and checks one group of settings, and names what is missing or wrong. */
export function env<K extends keyof Schemas>(group: K): z.infer<Schemas[K]> {
  if (!cache.has(group)) {
    const present = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value));
    const result = schemas[group].safeParse(present);
    if (!result.success) {
      const names = result.error.issues.map((issue) => `${issue.path.join(".")} (${issue.message})`);
      throw new Error(`Check your environment variables (see .env.example): ${names.join(", ")}`);
    }
    cache.set(group, result.data);
  }
  return cache.get(group) as z.infer<Schemas[K]>;
}
