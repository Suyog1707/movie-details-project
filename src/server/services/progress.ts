import type { z } from "zod";
import { isEpisodeAvailable } from "@/shared/availability";
import type { progressSchema } from "@/shared/schemas";
import type { MediaType, WatchEntry } from "@/shared/types";
import { ApiError } from "../api-error";
import { WatchProgress, type WatchProgressFields } from "../models/watch-progress";
import { getTitle } from "../tmdb/title";
import { cardToSnapshot, getAvailability, markAvailable, snapshotToCard } from "./library";

/** Past this share of the running time, only credits are left. */
const FINISHED_AT = 0.95;

const toEntry = (row: WatchProgressFields) => ({
  season: row.season ?? undefined,
  episode: row.episode ?? undefined,
  position: row.position,
  duration: row.duration,
  finished: row.finished,
});

export async function listProgress(user: string): Promise<WatchEntry[]> {
  const rows = await WatchProgress.find({ user }).sort({ updatedAt: -1 }).limit(100).lean();
  const cards = await markAvailable(rows.map((row) => snapshotToCard(row.mediaType, row.mediaId, row)));
  return rows.map((row, index) => ({ card: cards[index]!, ...toEntry(row) }));
}

export async function getProgress(user: string, mediaType: MediaType, mediaId: number) {
  const row = await WatchProgress.findOne({ user, mediaType, mediaId }).lean();
  return row && toEntry(row);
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
  const key = { user, mediaType, mediaId };
  const $set = { season, episode, position, duration, finished: duration > 0 && position / duration >= FINISHED_AT };
  const updated = await WatchProgress.updateOne(key, { $set });
  if (updated.matchedCount > 0) return;
  const title = await getTitle(mediaType, mediaId);
  if (!title) throw new ApiError(404, "We couldn't find that title.");
  await WatchProgress.updateOne(key, { $set: { ...$set, ...cardToSnapshot(title) } }, { upsert: true });
}

export async function deleteProgress(user: string, mediaType: MediaType, mediaId: number) {
  await WatchProgress.deleteOne({ user, mediaType, mediaId });
}
