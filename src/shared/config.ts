/** Public settings, safe for the browser. The one home for names, addresses and limits. */
export const SITE_NAME = "CineVerse";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200";
export const REALTIME_URL = process.env.NEXT_PUBLIC_REALTIME_URL || "http://localhost:4200";
export const PLAYER_ORIGIN = process.env.NEXT_PUBLIC_PLAYER_ORIGIN || "http://localhost:4300";
export const TMDB_IMAGE_URL =
  process.env.NEXT_PUBLIC_TMDB_IMAGE_URL || "https://image.tmdb.org/t/p";
/** Six hex digits without "#", as the player's `color` option expects. Matches --color-brand. */
export const PLAYER_COLOR = "E50914";
