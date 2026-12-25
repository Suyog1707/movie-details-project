import { cache } from "react";
import type { Sort } from "@/shared/media";
import type { Genre, MediaPage, MediaType } from "@/shared/types";
import { tmdb, TmdbError } from "./client";
import { type RawDetails, type RawList, type RawSeason, toCards, toDetails, toEpisodes } from "./map";

const DAY = 86400;
/** TMDB refuses pages above this. */
const LAST_PAGE = 500;

export async function getList(path: string, type?: MediaType) {
  const data = await tmdb<RawList>(path);
  return toCards(data.results, type);
}

const toPage = (data: RawList, type?: MediaType): MediaPage => ({
  items: toCards(data.results, type),
  page: data.page,
  totalPages: Math.min(data.total_pages, LAST_PAGE),
});

export async function browse(type: MediaType, options: { genre?: number; sort: Sort; page: number }) {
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
    ...(options.genre ? { with_genres: options.genre } : {}),
    include_adult: "false",
    page: options.page,
  });
  return toPage(data, type);
}

export async function search(query: string, page: number) {
  const data = await tmdb<RawList>("/search/multi", { query, page, include_adult: "false" });
  return toPage(data);
}

export async function getGenres(type: MediaType) {
  const data = await tmdb<{ genres: Genre[] }>(`/genre/${type}/list`, {}, { revalidate: DAY });
  return data.genres;
}

/** Returns null when TMDB has no such title. */
export const getTitle = cache(async (type: MediaType, id: number) => {
  try {
    const raw = await tmdb<RawDetails>(`/${type}/${id}`, {
      append_to_response: "credits,videos,images,recommendations,watch/providers",
      include_image_language: "en,null",
    });
    return toDetails(raw, type);
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) return null;
    throw error;
  }
});

export async function getSeason(id: number, season: number) {
  try {
    return toEpisodes(await tmdb<RawSeason>(`/tv/${id}/season/${season}`));
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) return null;
    throw error;
  }
}
