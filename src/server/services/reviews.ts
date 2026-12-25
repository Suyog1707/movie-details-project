import { and, desc, eq } from "drizzle-orm";
import type { MediaType, Review } from "@/shared/types";
import { db } from "../db";
import { reviews, users } from "../schema";

export async function listReviews(type: MediaType, id: number): Promise<Review[]> {
  const rows = await db()
    .select({ userId: users.id, name: users.displayName, content: reviews.content, createdAt: reviews.createdAt })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(and(eq(reviews.mediaType, type), eq(reviews.mediaId, id)))
    .orderBy(desc(reviews.createdAt))
    .limit(50);
  return rows.map(({ userId, name, content, createdAt }) => ({
    id: userId,
    author: { id: userId, name },
    content,
    createdAt: createdAt.toISOString(),
  }));
}

/** Each user has one review per title, so saving again edits it. */
export async function saveReview(userId: string, mediaType: MediaType, mediaId: number, content: string) {
  await db()
    .insert(reviews)
    .values({ userId, mediaType, mediaId, content })
    .onConflictDoUpdate({ target: [reviews.userId, reviews.mediaType, reviews.mediaId], set: { content } });
}

export async function deleteReview(userId: string, type: MediaType, id: number) {
  await db()
    .delete(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.mediaType, type), eq(reviews.mediaId, id)));
}
