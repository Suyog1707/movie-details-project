import { cache } from "react";
import type { MediaType } from "@/shared/types";
import { tmdb, TmdbError } from "./client";
import { type RawDetails, type RawSeason, toDetails, toEpisodes } from "./map";

async function orNull<T>(work: Promise<T>) {
  try {
    return await work;
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) return null;
    throw error;
  }
}

/** Returns null when TMDB has no such title. */
export const getTitle = cache(async (type: MediaType, id: number) => {
  const raw = await orNull(
    tmdb<RawDetails>(`/${type}/${id}`, {
      append_to_response: "credits,videos,images,recommendations,watch/providers",
      include_image_language: "en,null",
    }),
  );
  return raw && toDetails(raw, type);
});

/** Returns null when the show has no such season. */
export async function getSeason(id: number, season: number) {
  const raw = await orNull(tmdb<RawSeason>(`/tv/${id}/season/${season}`));
  return raw && toEpisodes(raw);
}
