import type { MediaCard, MediaType } from "@/shared/types";
import { ApiError } from "../api-error";
import { Favorite } from "../models/favorite";
import { getTitle } from "../tmdb/title";
import { cardToSnapshot, markAvailable, snapshotToCard } from "./library";

const MAX_ITEMS = 500;

export async function getWatchlist(userId: string): Promise<MediaCard[]> {
  const entries = await Favorite.find({ user: userId }).sort({ createdAt: -1 }).limit(MAX_ITEMS).lean();
  const cards = await Promise.all(
    entries.map(async (entry) => {
      const type = entry.mediaType ?? "movie";
      if (entry.title) return snapshotToCard(type, entry.mediaId, entry);
      // Saved by the old backend, which kept only the id. Fill in the rest once.
      const title = await getTitle(type, entry.mediaId).catch(() => null);
      if (!title) return null;
      await Favorite.updateOne({ _id: entry._id }, { $set: cardToSnapshot(title) });
      return snapshotToCard(type, entry.mediaId, title);
    }),
  );
  return markAvailable(cards.filter((card) => card !== null));
}

export async function addToWatchlist(userId: string, type: MediaType, id: number) {
  const title = await getTitle(type, id);
  if (!title) throw new ApiError(404, "We couldn't find that title.");
  if ((await Favorite.countDocuments({ user: userId })) >= MAX_ITEMS) {
    throw new ApiError(400, `Your watchlist is full (${MAX_ITEMS} titles). Remove one first.`);
  }
  await Favorite.updateOne(
    { user: userId, mediaType: type, mediaId: id },
    { $set: cardToSnapshot(title) },
    { upsert: true },
  );
}

export async function removeFromWatchlist(userId: string, type: MediaType, id: number) {
  await Favorite.deleteOne({ user: userId, mediaType: type, mediaId: id });
}
