import type { MediaType } from "./types";

/** One season the server has. Without `lastEpisode`, the whole season is available. */
export type SeasonLimit = { season: number; lastEpisode?: number };

export function isEpisodeAvailable(limits: SeasonLimit[], season: number, episode: number) {
  if (limits.length === 0) return true;
  const limit = limits.find((item) => item.season === season);
  return limit !== undefined && (limit.lastEpisode === undefined || episode <= limit.lastEpisode);
}

export type TitleLine = { type: MediaType; id: number; limits: SeasonLimit[] };

/**
 * Reads one line of the admin import box:
 *   movie 1001        a film
 *   tv 2001           a whole show
 *   tv 2001 1, 2:4    season 1, and season 2 up to episode 4
 */
export function parseTitleLine(line: string): TitleLine | null {
  const match = line.trim().match(/^(movie|tv)[\s,]+([1-9]\d{0,8})(?:\s+(.+))?$/i);
  if (!match) return null;
  const type = match[1]!.toLowerCase() as MediaType;
  if (match[3] && type === "movie") return null;
  const limits: SeasonLimit[] = [];
  for (const part of match[3]?.split(",") ?? []) {
    const piece = part.trim().match(/^([1-9]\d{0,2})(?::([1-9]\d{0,3}))?$/);
    if (!piece) return null;
    const season = Number(piece[1]);
    if (limits.some((limit) => limit.season === season)) return null;
    limits.push(piece[2] ? { season, lastEpisode: Number(piece[2]) } : { season });
  }
  return { type, id: Number(match[2]), limits: limits.sort((a, b) => a.season - b.season) };
}

export const formatLimits = (limits: SeasonLimit[]) =>
  limits.length === 0
    ? "All seasons"
    : limits
        .map(({ season, lastEpisode }) => `Season ${season}${lastEpisode ? `, to episode ${lastEpisode}` : ""}`)
        .join("; ");
