import { and, desc, eq } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import type { SeasonLimit, TitleLine } from "@/shared/availability";
import type { MediaCard, MediaPage, MediaType } from "@/shared/types";
import { db } from "../db";
import { titles } from "../schema";
import { getTitle } from "../tmdb/title";

const TAG = "titles";
const PAGE_SIZE = 24;

type Entry = { type: MediaType; id: number; limits: SeasonLimit[] };
const keyOf = (type: MediaType, id: number) => `${type}:${id}`;

type Snapshot = Pick<MediaCard, "title" | "year" | "poster" | "backdrop" | "rating">;

export const snapshotToCard = (row: Snapshot & { mediaType: MediaType; mediaId: number }): MediaCard => ({
  type: row.mediaType,
  id: row.mediaId,
  ...cardToSnapshot(row),
  overview: "",
  genreIds: [],
});

export const cardToSnapshot = ({ title, year, poster, backdrop, rating }: Snapshot): Snapshot => ({
  title,
  year,
  poster,
  backdrop,
  rating,
});

/**
 * A build prerenders pages that list titles, and must not fail because the database server is
 * away. Running pages keep the error, so Next goes on showing their last good copy.
 */
const unlessBuilding = <T>(work: Promise<T>, fallback: T) =>
  work.catch((error) => {
    if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw error;
    console.error("Building without the title list:", error);
    return fallback;
  });

/** Every available title, shared by all visitors. Refreshed when an admin changes the list. */
const cachedEntries = unstable_cache(
  async (): Promise<Entry[]> =>
    db().select({ type: titles.mediaType, id: titles.mediaId, limits: titles.limits }).from(titles),
  ["available-titles"],
  { tags: [TAG], revalidate: 600 },
);

const readEntries = () => unlessBuilding(cachedEntries(), []);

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

const cachedLibraryPage = unstable_cache(
  async (page: number): Promise<MediaPage> => {
    const [rows, total] = await Promise.all([
      db()
        .select()
        .from(titles)
        .orderBy(desc(titles.createdAt), desc(titles.mediaId))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      db().$count(titles),
    ]);
    return {
      items: rows.map((row) => ({ ...snapshotToCard(row), available: true })),
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
    };
  },
  ["library-page"],
  { tags: [TAG], revalidate: 600 },
);

export const getLibraryPage = (page: number) =>
  unlessBuilding(cachedLibraryPage(page), { items: [], page, totalPages: 0 });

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
      const values = { ...cardToSnapshot(title), limits };
      await db()
        .insert(titles)
        .values({ mediaType: type, mediaId: id, ...values })
        .onConflictDoUpdate({ target: [titles.mediaType, titles.mediaId], set: values });
      added++;
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  refreshLibrary();
  return { added, failed };
}

export async function removeTitle(type: MediaType, id: number) {
  await db().delete(titles).where(and(eq(titles.mediaType, type), eq(titles.mediaId, id)));
  refreshLibrary();
}

export const listTitlesForAdmin = () =>
  db()
    .select({ type: titles.mediaType, id: titles.mediaId, title: titles.title, year: titles.year, limits: titles.limits })
    .from(titles)
    .orderBy(desc(titles.createdAt), desc(titles.mediaId))
    .limit(2000);
