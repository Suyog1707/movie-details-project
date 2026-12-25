"use client";

import { TMDB_IMAGE_URL } from "@/shared/config";

const WIDTHS = [92, 154, 185, 300, 342, 500, 780, 1280];

/** Maps a TMDB image path to the smallest TMDB size that covers the requested width. */
export default function tmdbImageLoader({ src, width }: { src: string; width: number }) {
  if (!src.startsWith("/") || src.startsWith("//")) return src;
  const size = WIDTHS.find((candidate) => candidate >= width);
  return `${TMDB_IMAGE_URL}/${size ? `w${size}` : "original"}${src}`;
}
