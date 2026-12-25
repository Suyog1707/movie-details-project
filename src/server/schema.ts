import { sql } from "drizzle-orm";
import {
  boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { SeasonLimit } from "@/shared/availability";
import type { SavedList } from "@/shared/saved";
import type { SeasonSummary } from "@/shared/types";

/**
 * Every table. After a change, run `npm run db:generate` to write the matching SQL into
 * `drizzle/`, then `npm run db:setup` to apply it. Column names become snake_case.
 */
const moment = () => timestamp({ withTimezone: true });
const createdAt = () => moment().notNull().defaultNow();
export const mediaTypes = pgEnum("media_type", ["movie", "tv"]);

export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    userName: text().notNull(),
    displayName: text().notNull(),
    bio: text().notNull().default(""),
    passwordHash: text().notNull(),
    createdAt: createdAt(),
  },
  // "Asha" and "asha" are the same username, so nobody can pose as someone else.
  (table) => [uniqueIndex("users_user_name").on(sql`lower(${table.userName})`)],
);

const userId = () => uuid().notNull().references(() => users.id, { onDelete: "cascade" });

export const sessions = pgTable(
  "sessions",
  { tokenHash: text().primaryKey(), userId: userId(), expiresAt: moment().notNull() },
  (table) => [index("sessions_user").on(table.userId), index("sessions_expiry").on(table.expiresAt)],
);

export const rateLimits = pgTable(
  "rate_limits",
  { key: text().primaryKey(), count: integer().notNull(), expiresAt: moment().notNull() },
  (table) => [index("rate_limits_expiry").on(table.expiresAt)],
);

const media = { mediaType: mediaTypes().notNull(), mediaId: integer().notNull() };
/** The parts of a title kept next to a record, so lists do not call TMDB for every row. */
const snapshot = {
  title: text().notNull(),
  year: text().notNull(),
  poster: text(),
  backdrop: text(),
  rating: real().notNull(),
};

/** What the video server has. An empty `limits` means every season and episode. */
export const titles = pgTable(
  "titles",
  { ...media, ...snapshot, limits: jsonb().$type<SeasonLimit[]>().notNull(), createdAt: createdAt() },
  (table) => [
    primaryKey({ columns: [table.mediaType, table.mediaId] }),
    index("titles_newest").on(table.createdAt.desc()),
  ],
);

const savedTitles = <Name extends SavedList>(name: Name) =>
  pgTable(name, { userId: userId(), ...media, ...snapshot, createdAt: createdAt() }, (table) => [
    primaryKey({ columns: [table.userId, table.mediaType, table.mediaId] }),
    index(`${name}_newest`).on(table.userId, table.createdAt.desc()),
  ]);

export const watchlist = savedTitles("watchlist");
export const favorites = savedTitles("favorites");

export const reviews = pgTable(
  "reviews",
  { userId: userId(), ...media, content: text().notNull(), createdAt: createdAt() },
  (table) => [
    primaryKey({ columns: [table.userId, table.mediaType, table.mediaId] }),
    index("reviews_newest").on(table.mediaType, table.mediaId, table.createdAt.desc()),
  ],
);

/** Where a user stopped. One row per title, holding the latest episode for shows. */
export const watchProgress = pgTable(
  "watch_progress",
  {
    userId: userId(),
    ...media,
    ...snapshot,
    season: integer(),
    episode: integer(),
    position: integer().notNull(),
    duration: integer().notNull(),
    finished: boolean().notNull(),
    updatedAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.mediaType, table.mediaId] }),
    index("watch_progress_newest").on(table.userId, table.updatedAt.desc()),
  ],
);

/** The lasting record of a party. What happens inside it lives in Redis. */
export const parties = pgTable(
  "parties",
  {
    code: text().primaryKey(),
    hostId: userId(),
    hostName: text().notNull(),
    isPublic: boolean().notNull(),
    ...media,
    season: integer(),
    episode: integer(),
    title: text().notNull(),
    backdrop: text(),
    /** The room name the host chose. Empty means the title. */
    name: text(),
    /** Set for a private party. Never leaves the server. */
    passwordHash: text(),
    seasons: jsonb().$type<SeasonSummary[]>().notNull().default([]),
    limits: jsonb().$type<SeasonLimit[]>().notNull().default([]),
    memberCount: integer().notNull().default(0),
    activeAt: createdAt(),
  },
  (table) => [index("parties_active").on(table.isPublic, table.activeAt.desc())],
);
