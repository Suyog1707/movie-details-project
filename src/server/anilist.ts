import type { AnimeEpisode, EpisodeRef } from "@/shared/episodes";
import type { SeasonSummary } from "@/shared/types";
import { env } from "./env";

const DAY = 86400;
/** Longest chain of sequels that is followed. */
const MOST_STEPS = 15;
/** Formats that hold a show's numbered episodes. Films and extras in the chain are passed over. */
const SERIES = ["TV", "TV_SHORT", "ONA"];

type Entry = {
  id: number;
  format: string | null;
  /** Null while the number is not known, as for a show that is still running. */
  episodes: number | null;
  startDate: { year: number | null };
  title: { native: string | null };
  relations: { edges: { relationType: string; node: { id: number; format: string | null } }[] };
};

const FIELDS = "id format episodes startDate { year } title { native } relations { edges { relationType node { id format } } }";
const SEARCH = `query ($name: String) { Page(perPage: 10) { media(search: $name, type: ANIME, format_in: [TV, TV_SHORT, ONA], sort: SEARCH_MATCH) { ${FIELDS} } } }`;
const BY_ID = `query ($id: Int) { Media(id: $id, type: ANIME) { ${FIELDS} } }`;

async function ask<T>(query: string, variables: Record<string, string | number>): Promise<T> {
  const response = await fetch(env("anilist").ANILIST_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: DAY },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`AniList answered ${response.status}`);
  return ((await response.json()) as { data: T }).data;
}

/**
 * Turns a TMDB season and episode into AniList's numbering. AniList often gives each season its
 * own ID, and sometimes keeps a long show under one, so this counts episodes from the first run
 * through its sequels. Returns null when there is no sure match; the show then plays as TV.
 */
export async function findAnimeEpisode(
  show: { name: string; year: string; seasons: SeasonSummary[] },
  { season, episode }: EpisodeRef,
): Promise<AnimeEpisode | null> {
  try {
    const { Page } = await ask<{ Page: { media: Entry[] } }>(SEARCH, { name: show.name });
    const sameYear = Page.media.filter((item) => String(item.startDate.year) === show.year);
    let entry = sameYear.find((item) => item.title.native === show.name) ?? sameYear[0];

    let left = show.seasons
      .filter((item) => item.number < season)
      .reduce((total, item) => total + item.episodeCount, episode);

    for (let step = 0; entry && step < MOST_STEPS; step++) {
      if (SERIES.includes(entry.format ?? "")) {
        if (entry.episodes === null || left <= entry.episodes) return { anilistId: entry.id, episode: left };
        left -= entry.episodes;
      }
      const sequels = entry.relations.edges.filter((edge) => edge.relationType === "SEQUEL").map((edge) => edge.node);
      const next = sequels.find((node) => SERIES.includes(node.format ?? "")) ?? sequels[0];
      entry = next && (await ask<{ Media: Entry }>(BY_ID, { id: next.id })).Media;
    }
  } catch (error) {
    console.error("AniList lookup failed", error);
  }
  return null;
}
