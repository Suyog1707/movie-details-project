import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { SITE_URL } from "@/shared/config";
import type { PublicUser } from "@/shared/types";
import { ApiError } from "../api-error";
import { db } from "../db";
import { env } from "../env";
import { rateLimit } from "../rate-limit";
import { sessions, users } from "../schema";

export const SESSION_COOKIE = "cineverse_session";
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

// Only a hash is stored, so a leaked database cannot be used to log in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + LIFETIME_MS);
  await db().insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SITE_URL.startsWith("https://"),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

/** Logs the user out everywhere except the current browser. */
export async function endOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  await db().delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, hashToken(token))));
}

export async function getUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [user] = await db()
    .select({ id: users.id, userName: users.userName, displayName: users.displayName, bio: users.bio })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  if (!user) return null;
  const admins = env("admin").ADMIN_USERNAMES.map((name) => name.toLowerCase());
  return { ...user, isAdmin: admins.includes(user.userName.toLowerCase()) };
}

export async function requireUser() {
  const user = await getUser();
  if (!user) throw new ApiError(401, "Log in to continue.");
  return user;
}

/** For requests that change something. Far more than a person needs, but too few for a script. */
export async function requireWriter() {
  const user = await requireUser();
  await rateLimit(`write:${user.id}`, 90, 60);
  return user;
}

export async function requireAdmin() {
  const user = await requireWriter();
  if (!user.isAdmin) throw new ApiError(403, "Only admins can do this.");
  return user;
}
