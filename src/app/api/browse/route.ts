import { z } from "zod";
import { browse } from "@/server/tmdb";
import { publicApi } from "@/server/api";
import type { Sort } from "@/shared/media";

const query = z.object({
  type: z.enum(["movie", "tv", "anime"]),
  genre: z.coerce.number().int().positive().optional(),
  sort: z.enum(["popular", "rating", "newest"] satisfies Sort[]).default("popular"),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export const GET = publicApi(async (request) => {
  const { type, ...options } = query.parse(Object.fromEntries(new URL(request.url).searchParams));
  return browse(type, options);
});
