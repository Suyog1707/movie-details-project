import { notFound } from "next/navigation";
import { getAvailability } from "@/server/services/library";
import { getTitle } from "@/server/tmdb/title";
import { isEpisodeAvailable } from "@/shared/availability";
import { parseId } from "@/shared/media";
import type { MediaType } from "@/shared/types";

export type Playable = NonNullable<Awaited<ReturnType<typeof loadPlayable>>>;

/** Loads a title for playback. `available` is false when the video server does not have it. */
export async function loadPlayable(type: MediaType, rawId: string, rawSeason?: string, rawEpisode?: string) {
  const id = parseId(rawId);
  const season = rawSeason === undefined ? undefined : parseId(rawSeason);
  const episode = rawEpisode === undefined ? undefined : parseId(rawEpisode);
  if (!id || season === null || episode === null) notFound();
  const title = await getTitle(type, id);
  if (!title) notFound();
  if (season && episode) {
    const known = title.seasons.find((item) => item.number === season);
    if (!known || episode > known.episodeCount) notFound();
  }
  const limits = await getAvailability(type, id);
  return {
    media: { type, id, season, episode },
    title: title.title,
    seasons: title.seasons,
    limits: limits ?? [],
    available: limits !== null && (!season || !episode || isEpisodeAvailable(limits, season, episode)),
  };
}
