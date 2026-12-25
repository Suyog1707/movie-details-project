import { z } from "zod";
import { publicApi } from "@/server/api";
import { search } from "@/server/tmdb";

const query = z.object({
  q: z.string().trim().min(1).max(100),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export const GET = publicApi(async (request) => {
  const { q, page } = query.parse(Object.fromEntries(new URL(request.url).searchParams));
  return search(q.toLowerCase(), page);
});
