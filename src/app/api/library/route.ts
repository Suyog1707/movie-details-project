import { z } from "zod";
import { publicApi } from "@/server/api";
import { getLibraryPage } from "@/server/services/library";

const query = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) });

export const GET = publicApi(async (request) => {
  const { page } = query.parse(Object.fromEntries(new URL(request.url).searchParams));
  return getLibraryPage(page);
  // Short, so titles an admin adds or removes show up soon.
}, 30);
