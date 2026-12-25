import { publicApi } from "@/server/api";
import { ApiError } from "@/server/api-error";
import { getSeason } from "@/server/tmdb/title";
import { parseId } from "@/shared/media";

export const GET = publicApi<{ params: Promise<{ id: string; season: string }> }>(
  async (_request, { params }) => {
    const { id, season } = await params;
    const [showId, number] = [parseId(id), parseId(season)];
    const episodes = showId && number ? await getSeason(showId, number) : null;
    if (!episodes) throw new ApiError(404, "We couldn't find that season.");
    return { episodes };
  },
);
