import { isEpisodeAvailable, type SeasonLimit } from "./availability";
import type { MediaType, SeasonSummary } from "./types";

/** What is playing. Season and episode are set only for shows. */
export type PlayableMedia = { type: MediaType; id: number; season?: number; episode?: number };

/** An anime episode as the player knows it: AniList has its own ID for each run of a show. */
export type AnimeEpisode = { anilistId: number; episode: number };

export type EpisodeRef = { season: number; episode: number };

/** The next episode the server has, moving on to later seasons when needed. */
export function nextEpisode(seasons: SeasonSummary[], limits: SeasonLimit[], current: EpisodeRef): EpisodeRef | null {
  const season = seasons.find((item) => item.number === current.season);
  const following = { season: current.season, episode: current.episode + 1 };
  if (season && following.episode <= season.episodeCount && isEpisodeAvailable(limits, following.season, following.episode)) {
    return following;
  }
  const later = seasons
    .filter((item) => item.number > current.season && isEpisodeAvailable(limits, item.number, 1))
    .sort((a, b) => a.number - b.number)[0];
  return later ? { season: later.number, episode: 1 } : null;
}

export const episodeLabel = (season?: number, episode?: number) =>
  season && episode ? `Season ${season}, episode ${episode}` : "";
