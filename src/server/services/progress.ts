import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import { isEpisodeAvailable } from "@/shared/availability";
import type { progressSchema } from "@/shared/schemas";
import type { MediaType, WatchEntry } from "@/shared/types";
import { ApiError } from "../api-error";
import { db } from "../db";
import { watchProgress } from "../schema";
import { getTitle } from "../tmdb/title";
import { cardToSnapshot, getAvailability, markAvailable, snapshotToCard } from "./library";

/** Past this share of the running time, only credits are left. */
const FINISHED_AT = 0.95;

const ofTitle = (user: string, type: MediaType, id: number) =>
  and(eq(watchProgress.userId, user), eq(watchProgress.mediaType, type), eq(watchProgress.mediaId, id));

const toEntry = (row: typeof watchProgress.$inferSelect) => ({
  season: row.season ?? undefined,
  episode: row.episode ?? undefined,
  position: row.position,
  duration: row.duration,
  finished: row.finished,
});

export async function listProgress(user: string): Promise<WatchEntry[]> {
  const rows = await db()
    .select()
    .from(watchProgress)
    .where(eq(watchProgress.userId, user))
    .orderBy(desc(watchProgress.updatedAt))
    .limit(100);
  const cards = await markAvailable(rows.map(snapshotToCard));
  return rows.map((row, index) => ({ card: cards[index]!, ...toEntry(row) }));
}

export async function getProgress(user: string, mediaType: MediaType, mediaId: number) {
  const [row] = await db().select().from(watchProgress).where(ofTitle(user, mediaType, mediaId));
  return row ? toEntry(row) : null;
}

export async function saveProgress(
  user: string,
  mediaType: MediaType,
  mediaId: number,
  input: z.infer<typeof progressSchema>,
) {
  const { season, episode, position, duration } = input;
  if ((mediaType === "tv") !== (season !== undefined && episode !== undefined)) {
    throw new ApiError(400, "Shows need a season and an episode, and movies must not have them.");
  }
  const limits = await getAvailability(mediaType, mediaId);
  if (!limits || (season && episode && !isEpisodeAvailable(limits, season, episode))) {
    throw new ApiError(404, "Our server doesn't have this title.");
  }
  const values = {
    season: season ?? null,
    episode: episode ?? null,
    position,
    duration,
    finished: duration > 0 && position / duration >= FINISHED_AT,
    updatedAt: new Date(),
  };
  const updated = await db()
    .update(watchProgress)
    .set(values)
    .where(ofTitle(user, mediaType, mediaId))
    .returning({ id: watchProgress.mediaId });
  if (updated.length > 0) return;
  const title = await getTitle(mediaType, mediaId);
  if (!title) throw new ApiError(404, "We couldn't find that title.");
  await db()
    .insert(watchProgress)
    .values({ userId: user, mediaType, mediaId, ...cardToSnapshot(title), ...values })
    .onConflictDoUpdate({
      target: [watchProgress.userId, watchProgress.mediaType, watchProgress.mediaId],
      set: values,
    });
}

export async function deleteProgress(user: string, mediaType: MediaType, mediaId: number) {
  await db().delete(watchProgress).where(ofTitle(user, mediaType, mediaId));
}
