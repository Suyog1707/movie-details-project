import type { MediaType } from "./types";

export const isMediaType = (value: unknown): value is MediaType => value === "movie" || value === "tv";

export const titleHref = (type: MediaType, id: number) => `/${type}/${id}`;

/** Shows open at the first episode unless another one is given. */
export const watchHref = (type: MediaType, id: number, season = 1, episode = 1) =>
  type === "movie" ? `/watch/movie/${id}` : `/watch/tv/${id}/${season}/${episode}`;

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
