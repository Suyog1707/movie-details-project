/** Public settings, safe for the browser. The one home for names, addresses and limits. */

/** Keeps only "https://host", so a pasted link with a path or a slash at the end works too. */
const originOf = (address: string) => new URL(/^https?:\/\//.test(address) ? address : `https://${address}`).origin;

export const SITE_NAME = "CineVerse";
export const SITE_URL = originOf(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200");
export const REALTIME_URL = originOf(process.env.NEXT_PUBLIC_REALTIME_URL || "http://localhost:4200");
export const PLAYER_ORIGIN = originOf(process.env.NEXT_PUBLIC_PLAYER_ORIGIN || "http://localhost:4300");
export const TMDB_IMAGE_URL =
  process.env.NEXT_PUBLIC_TMDB_IMAGE_URL || "https://image.tmdb.org/t/p";
/** Six hex digits without "#", as the player's `color` option expects. */
export const PLAYER_COLOR = "2E3135";
