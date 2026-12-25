import { api, readJson } from "@/server/api";
import { requireUser } from "@/server/auth/session";
import { connectDb } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";
import { type MediaContext, readMedia } from "@/server/route-params";
import { deleteReview, listReviews, saveReview } from "@/server/services/reviews";
import { reviewSchema } from "@/shared/schemas";

export const GET = api<MediaContext>(async (_request, context) => {
  const { type, id } = await readMedia(context);
  await connectDb();
  return { reviews: await listReviews(type, id) };
});

export const PUT = api<MediaContext>(async (request, context) => {
  const [user, { type, id }] = await Promise.all([requireUser(), readMedia(context)]);
  const { content } = await readJson(request, reviewSchema);
  await rateLimit(`review:${user.id}`, 20, 60 * 60);
  await saveReview(user.id, type, id, content);
  return { reviews: await listReviews(type, id) };
});

export const DELETE = api<MediaContext>(async (_request, context) => {
  const [user, { type, id }] = await Promise.all([requireUser(), readMedia(context)]);
  await deleteReview(user.id, type, id);
  return { reviews: await listReviews(type, id) };
});
