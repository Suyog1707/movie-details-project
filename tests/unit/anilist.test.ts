import { afterEach, expect, test, vi } from "vitest";
import { findAnimeEpisode } from "@/server/anilist";

const run = (id: number, format: string, episodes: number | null, sequel?: [number, string]) => ({
  id,
  format,
  episodes,
  startDate: { year: 2013 },
  title: { native: "テスト" },
  relations: { edges: sequel ? [{ relationType: "SEQUEL", node: { id: sequel[0], format: sequel[1] } }] : [] },
});

/** Season 1, a film, then a second run that is still airing. */
const ENTRIES = [run(1, "TV", 12, [2, "MOVIE"]), run(2, "MOVIE", 1, [3, "TV"]), run(3, "TV", null)];
const SHOW = { name: "テスト", year: "2013", seasons: [{ number: 1, name: "Season 1", episodeCount: 12 }] };

afterEach(() => vi.unstubAllGlobals());

function stubAniList() {
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    const { id } = JSON.parse(init.body).variables;
    const data = id ? { Media: ENTRIES.find((entry) => entry.id === id) } : { Page: { media: [ENTRIES[0]] } };
    return Response.json({ data });
  });
}

test("an episode within the first run keeps its number", async () => {
  stubAniList();
  expect(await findAnimeEpisode(SHOW, { season: 1, episode: 12 })).toEqual({ anilistId: 1, episode: 12 });
});

test("later seasons count on into the sequels, passing over films", async () => {
  stubAniList();
  expect(await findAnimeEpisode(SHOW, { season: 2, episode: 3 })).toEqual({ anilistId: 3, episode: 3 });
});

test("no match from the same year gives no answer", async () => {
  stubAniList();
  expect(await findAnimeEpisode({ ...SHOW, year: "1999" }, { season: 1, episode: 1 })).toBeNull();
});
