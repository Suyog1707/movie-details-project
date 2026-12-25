import { playerUrl } from "@/features/player/messages";
import type { MediaType } from "./types";

export const isMediaType = (value: unknown): value is MediaType => value === "movie" || value === "tv";

/** What the browse pages list. Anime is not a TMDB type: it means Japanese animated shows. */
export type BrowseKind = MediaType | "anime";
export const isBrowseKind = (value: unknown): value is BrowseKind => value === "anime" || isMediaType(value);

export const titleHref = (type: MediaType, id: number) => `/${type}/${id}`;

/**
 * Where a Play button leads. A film goes straight to the player. A show goes there by way of
 * /play, which finds out first whether it is anime. Shows open at the first episode.
 */
export const watchHref = (type: MediaType, id: number, season = 1, episode = 1) =>
  type === "movie" ? playerUrl({ type, id }, { autoplay: true }) : `/play/tv/${id}/${season}/${episode}`;

export const typeLabel = (type: MediaType) => (type === "movie" ? "Movie" : "Show");

export const parseId = (value: string) => (/^[1-9]\d{0,8}$/.test(value) ? Number(value) : null);

export function formatRuntime(minutes: number | null) {
  if (!minutes) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(" ");
}

export const SORTS = {
  popular: "Most popular",
  rating: "Highest rated",
  newest: "Newest",
} as const;
export type Sort = keyof typeof SORTS;
export const isSort = (value: unknown): value is Sort => typeof value === "string" && value in SORTS;

/** Country used for "Where else to watch". */
export const PROVIDER_REGION = "IN";
