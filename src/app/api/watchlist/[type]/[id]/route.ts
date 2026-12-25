import { api } from "@/server/api";
import { requireWriter } from "@/server/auth/session";
import { type MediaContext, readMedia } from "@/server/route-params";
import { addToWatchlist, removeFromWatchlist } from "@/server/services/watchlist";

export const PUT = api<MediaContext>(async (_request, context) => {
  const [user, { type, id }] = await Promise.all([requireWriter(), readMedia(context)]);
  await addToWatchlist(user.id, type, id);
});

export const DELETE = api<MediaContext>(async (_request, context) => {
  const [user, { type, id }] = await Promise.all([requireWriter(), readMedia(context)]);
  await removeFromWatchlist(user.id, type, id);
});
