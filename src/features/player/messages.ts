import { PLAYER_COLOR, PLAYER_ORIGIN } from "@/shared/config";
import type { AnimeEpisode, PlayableMedia } from "@/shared/episodes";

export type PlayerEvent = {
  event: "play" | "pause" | "timeupdate" | "ended";
  currentTime: number;
  duration: number;
};

export type PlayerCommand =
  | { command: "play" | "pause" }
  | { command: "seek"; time: number }
  | { command: "setVolume"; volume: number }
  | { command: "setMuted"; muted: boolean };

export type PlayerMessage = { kind: "ready" } | { kind: "alive" } | ({ kind: "event" } & PlayerEvent);

const EVENTS = ["play", "pause", "timeupdate", "ended"];
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Reads a message from the player. Anything that is not a known message gives null. */
export function parsePlayerMessage(data: unknown): PlayerMessage | null {
  if (typeof data !== "string") return null;
  let message: Record<string, unknown> | null;
  try {
    message = JSON.parse(data);
  } catch {
    return null;
  }
  if (message?.type === "PLAYER_READY") return message.commands === true ? { kind: "ready" } : null;
  // Sent every second, also before the video starts.
  if (message?.type === "MEDIA_DATA") return { kind: "alive" };
  if (message?.type !== "PLAYER_EVENT") return null;
  // The player nests the details in `data` and may call the position `timestamp`. The older
  // flat shape of the embed API is read too.
  const body = typeof message.data === "object" && message.data ? (message.data as Record<string, unknown>) : message;
  const { event, duration } = body;
  const currentTime = body.currentTime ?? body.timestamp;
  if (!EVENTS.includes(event as string) || !isTime(currentTime)) return null;
  return {
    kind: "event",
    event: event as PlayerEvent["event"],
    currentTime,
    duration: isTime(duration) ? duration : 0,
  };
}

/**
 * `episodeControls` turns on the player's own next-episode and episode list options, for shows
 * opened on the player itself. A party leaves them off: the player does not report which episode
 * it moved to, so CineVerse changes episodes there.
 */
export function playerUrl(
  media: PlayableMedia,
  options: { progress?: number; autoplay?: boolean; episodeControls?: boolean; anime?: AnimeEpisode | null } = {},
) {
  const { anime } = options;
  const path = anime
    ? `/anime/${anime.anilistId}/${anime.episode}`
    : media.type === "movie"
      ? `/movie/${media.id}`
      : `/tv/${media.id}/${media.season ?? 1}/${media.episode ?? 1}`;
  const url = new URL(path, PLAYER_ORIGIN);
  url.searchParams.set("color", PLAYER_COLOR);
  const progress = Math.floor(options.progress ?? 0);
  if (progress > 0) url.searchParams.set("progress", String(progress));
  if (options.autoplay) url.searchParams.set("autoplay", "true");
  if (options.episodeControls && media.type === "tv") {
    for (const name of ["nextEpisode", "episodeSelector", "autoplayNextEpisode"]) url.searchParams.set(name, "true");
  }
  return url.href;
}
