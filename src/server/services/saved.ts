import { and, desc, eq } from "drizzle-orm";
import { isSavedList, type SavedList } from "@/shared/saved";
import type { MediaCard, MediaType } from "@/shared/types";
import { ApiError } from "../api-error";
import { db } from "../db";
import { favorites, watchlist } from "../schema";
import { getTitle } from "../tmdb/title";
import { cardToSnapshot, markAvailable, snapshotToCard } from "./library";

const MAX_ITEMS = 500;
const TABLES = { watchlist, favorites };

export function readList(value: string): SavedList {
  if (!isSavedList(value)) throw new ApiError(404, "We couldn't find that list.");
  return value;
}

export async function getSaved(list: SavedList, userId: string): Promise<MediaCard[]> {
  const table = TABLES[list];
  const rows = await db()
    .select()
    .from(table)
    .where(eq(table.userId, userId))
    .orderBy(desc(table.createdAt))
    .limit(MAX_ITEMS);
  return markAvailable(rows.map(snapshotToCard));
}

export async function addSaved(list: SavedList, userId: string, type: MediaType, id: number) {
  const table = TABLES[list];
  const title = await getTitle(type, id);
  if (!title) throw new ApiError(404, "We couldn't find that title.");
  if ((await db().$count(table, eq(table.userId, userId))) >= MAX_ITEMS) {
    throw new ApiError(400, `This list is full (${MAX_ITEMS} titles). Remove one first.`);
  }
  await db()
    .insert(table)
    .values({ userId, mediaType: type, mediaId: id, ...cardToSnapshot(title) })
    .onConflictDoNothing();
}

export async function removeSaved(list: SavedList, userId: string, type: MediaType, id: number) {
  const table = TABLES[list];
  await db()
    .delete(table)
    .where(and(eq(table.userId, userId), eq(table.mediaType, type), eq(table.mediaId, id)));
}
