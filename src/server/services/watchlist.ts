import { and, desc, eq } from "drizzle-orm";
import type { MediaCard, MediaType } from "@/shared/types";
import { ApiError } from "../api-error";
import { db } from "../db";
import { watchlist } from "../schema";
import { getTitle } from "../tmdb/title";
import { cardToSnapshot, markAvailable, snapshotToCard } from "./library";

const MAX_ITEMS = 500;

export async function getWatchlist(userId: string): Promise<MediaCard[]> {
  const rows = await db()
    .select()
    .from(watchlist)
    .where(eq(watchlist.userId, userId))
    .orderBy(desc(watchlist.createdAt))
    .limit(MAX_ITEMS);
  return markAvailable(rows.map(snapshotToCard));
}

export async function addToWatchlist(userId: string, type: MediaType, id: number) {
  const title = await getTitle(type, id);
  if (!title) throw new ApiError(404, "We couldn't find that title.");
  if ((await db().$count(watchlist, eq(watchlist.userId, userId))) >= MAX_ITEMS) {
    throw new ApiError(400, `Your watchlist is full (${MAX_ITEMS} titles). Remove one first.`);
  }
  await db()
    .insert(watchlist)
    .values({ userId, mediaType: type, mediaId: id, ...cardToSnapshot(title) })
    .onConflictDoNothing();
}

export async function removeFromWatchlist(userId: string, type: MediaType, id: number) {
  await db()
    .delete(watchlist)
    .where(and(eq(watchlist.userId, userId), eq(watchlist.mediaType, type), eq(watchlist.mediaId, id)));
}
