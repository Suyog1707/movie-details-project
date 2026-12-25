import type { MediaType, Review as ReviewView } from "@/shared/types";
import { Review } from "../models/review";
import { User } from "../models/user";

export async function listReviews(mediaType: MediaType, mediaId: number): Promise<ReviewView[]> {
  const reviews = await Review.find({ mediaType, mediaId }).sort({ createdAt: -1 }).limit(50).lean();
  const users = await User.find({ _id: { $in: reviews.map((review) => review.user) } })
    .select("displayName")
    .lean();
  const names = new Map(users.map((user) => [String(user._id), user.displayName]));
  return reviews.map((review) => ({
    id: String(review._id),
    author: { id: String(review.user), name: names.get(String(review.user)) ?? "Deleted user" },
    content: review.content,
    createdAt: review.createdAt.toISOString(),
  }));
}

/** Each user has one review per title, so saving again edits it. */
export async function saveReview(user: string, mediaType: MediaType, mediaId: number, content: string) {
  await Review.updateOne({ user, mediaType, mediaId }, { $set: { content } }, { upsert: true });
}

export async function deleteReview(user: string, mediaType: MediaType, mediaId: number) {
  await Review.deleteOne({ user, mediaType, mediaId });
}
