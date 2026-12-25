import { revalidateTag, unstable_cache } from "next/cache";
import type { SeasonLimit, TitleLine } from "@/shared/availability";
import type { MediaCard, MediaPage, MediaType } from "@/shared/types";
import { connectDb } from "../db";
import type { Snapshot } from "../models/snapshot";
import { Title } from "../models/title";
import { getTitle } from "../tmdb/title";

const TAG = "titles";
const PAGE_SIZE = 24;

type Entry = { type: MediaType; id: number; limits: SeasonLimit[] };
const keyOf = (type: MediaType, id: number) => `${type}:${id}`;

const toLimits = (limits: { season: number; lastEpisode?: number | null }[] = []): SeasonLimit[] =>
  limits.map(({ season, lastEpisode }) => (lastEpisode ? { season, lastEpisode } : { season }));

export function snapshotToCard(type: MediaType, id: number, data: Snapshot): MediaCard {
  return {
    type,
    id,
    title: data.title ?? "Untitled",
    year: data.year ?? "",
    overview: "",
    poster: data.poster ?? null,
    backdrop: data.backdrop ?? null,
    rating: data.rating ?? 0,
    genreIds: [],
  };
}

export const cardToSnapshot = ({ title, year, poster, backdrop, rating }: MediaCard): Snapshot => ({
  title,
  year,
  poster,
  backdrop,
  rating,
});

/** Every available title, shared by all visitors. Refreshed when an admin changes the list. */
const readEntries = unstable_cache(
  async (): Promise<Entry[]> => {
    await connectDb();
    const titles = await Title.find().select("mediaType mediaId limits -_id").lean();
    return titles.map((title) => ({
      type: title.mediaType,
      id: title.mediaId,
      limits: toLimits(title.limits),
    }));
  },
  ["available-titles"],
  { tags: [TAG], revalidate: 600 },
);

/** Returns the season limits when the server has the title, or null when it does not. */
export async function getAvailability(type: MediaType, id: number) {
  const entry = (await readEntries()).find((item) => item.type === type && item.id === id);
  return entry ? entry.limits : null;
}

/** Adds `available` to each card. */
export async function markAvailable(cards: MediaCard[]): Promise<MediaCard[]> {
  const known = new Set((await readEntries()).map((entry) => keyOf(entry.type, entry.id)));
  return cards.map((card) => ({ ...card, available: known.has(keyOf(card.type, card.id)) }));
}

export const markPage = async (page: MediaPage): Promise<MediaPage> => ({
  ...page,
  items: await markAvailable(page.items),
});

export const getLibraryPage = unstable_cache(
  async (page: number): Promise<MediaPage> => {
    await connectDb();
    const [titles, total] = await Promise.all([
      Title.find()
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Title.countDocuments(),
    ]);
    return {
      items: titles.map((title) => ({ ...snapshotToCard(title.mediaType, title.mediaId, title), available: true })),
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
    };
  },
  ["library-page"],
  { tags: [TAG], revalidate: 600 },
);

const refreshLibrary = () => revalidateTag(TAG, { expire: 0 });

/** Checks each title with TMDB, then saves it. Returns the ones that could not be added. */
export async function addTitles(lines: TitleLine[]) {
  const failed: string[] = [];
  const queue = [...lines];
  let added = 0;
  const worker = async () => {
    for (let line = queue.shift(); line; line = queue.shift()) {
      const { type, id, limits } = line;
      const title = await getTitle(type, id).catch(() => undefined);
      if (!title) {
        failed.push(`${type} ${id}: ${title === null ? "not on TMDB" : "TMDB did not answer, try again"}`);
        continue;
      }
      await Title.updateOne(
        { mediaType: type, mediaId: id },
        { $set: { ...cardToSnapshot(title), limits } },
        { upsert: true },
      );
      added++;
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  refreshLibrary();
  return { added, failed };
}

export async function removeTitle(type: MediaType, id: number) {
  await Title.deleteOne({ mediaType: type, mediaId: id });
  refreshLibrary();
}

export async function listTitlesForAdmin() {
  const titles = await Title.find().sort({ createdAt: -1 }).limit(2000).lean();
  return titles.map((title) => ({
    type: title.mediaType,
    id: title.mediaId,
    title: title.title ?? "Untitled",
    year: title.year ?? "",
    limits: toLimits(title.limits),
  }));
}
