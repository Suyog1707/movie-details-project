import type { BrowseKind, Sort } from "@/shared/media";
import type { Genre, MediaPage, MediaType } from "@/shared/types";
import { markAvailable, markPage } from "../services/library";
import { tmdb } from "./client";
import { ANIMATION_GENRE, type RawList, toCards } from "./map";

const DAY = 86400;
/** TMDB refuses pages above this. */
const LAST_PAGE = 500;

export async function getList(path: string, type?: MediaType) {
  const data = await tmdb<RawList>(path);
  return markAvailable(toCards(data.results, type));
}

const toPage = (data: RawList, type?: MediaType): MediaPage => ({
  items: toCards(data.results, type),
  page: data.page,
  totalPages: Math.min(data.total_pages, LAST_PAGE),
});

export async function browse(kind: BrowseKind, options: { genre?: number; sort: Sort; page: number }) {
  const type = kind === "anime" ? "tv" : kind;
  // A comma means "and", so an anime genre narrows the animated shows down.
  const genres = [kind === "anime" && ANIMATION_GENRE, options.genre].filter(Boolean).join(",");
  const dateField = type === "movie" ? "primary_release_date" : "first_air_date";
  const sorts: Record<Sort, Record<string, string | number>> = {
    popular: { sort_by: "popularity.desc" },
    rating: { sort_by: "vote_average.desc", "vote_count.gte": 500 },
    newest: {
      sort_by: `${dateField}.desc`,
      [`${dateField}.lte`]: new Date().toISOString().slice(0, 10),
      "vote_count.gte": 10,
    },
  };
  const data = await tmdb<RawList>(`/discover/${type}`, {
    ...sorts[options.sort],
    ...(genres ? { with_genres: genres } : {}),
    ...(kind === "anime" ? { with_original_language: "ja" } : {}),
    include_adult: "false",
    page: options.page,
  });
  return markPage(toPage(data, type));
}

export async function search(query: string, page: number) {
  const data = await tmdb<RawList>("/search/multi", { query, page, include_adult: "false" });
  return markPage(toPage(data));
}

export async function getGenres(kind: BrowseKind) {
  const type = kind === "anime" ? "tv" : kind;
  const data = await tmdb<{ genres: Genre[] }>(`/genre/${type}/list`, {}, { revalidate: DAY });
  return kind === "anime" ? data.genres.filter((genre) => genre.id !== ANIMATION_GENRE) : data.genres;
}
