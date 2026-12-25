import { notFound } from "next/navigation";
import { findAnimeEpisode } from "@/server/anilist";
import { getAvailability } from "@/server/services/library";
import { getTitle } from "@/server/tmdb/title";
import { isEpisodeAvailable } from "@/shared/availability";
import { parseId } from "@/shared/media";
import type { MediaType } from "@/shared/types";

export type Playable = NonNullable<Awaited<ReturnType<typeof loadPlayable>>>;

/** Loads a title for playback. `inLibrary` is true when an admin listed it, which watch parties need. */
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
  const [limits, anime] = await Promise.all([
    getAvailability(type, id),
    title.animeName && season && episode
      ? findAnimeEpisode({ name: title.animeName, year: title.year, seasons: title.seasons }, { season, episode })
      : null,
  ]);
  return {
    anime,
    media: { type, id, season, episode },
    title: title.title,
    seasons: title.seasons,
    inLibrary: limits !== null && (!season || !episode || isEpisodeAvailable(limits, season, episode)),
  };
}
