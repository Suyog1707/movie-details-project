import { api } from "@/server/api";
import { requireUser } from "@/server/auth/session";
import { getWatchlist } from "@/server/services/watchlist";

export const GET = api(async () => {
  const user = await requireUser();
  return { items: await getWatchlist(user.id) };
});
