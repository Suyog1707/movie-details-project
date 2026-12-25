import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { cookies } from "next/headers";
import { SITE_URL } from "@/shared/config";
import type { PublicUser } from "@/shared/types";
import { ApiError } from "../api-error";
import { connectDb } from "../db";
import { env } from "../env";
import { Session } from "../models/session";
import { User } from "../models/user";

export const SESSION_COOKIE = "cineverse_session";
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

// Only a hash is stored, so a leaked database cannot be used to log in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: Types.ObjectId) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + LIFETIME_MS);
  await Session.create({ tokenHash: hashToken(token), user: userId, expiresAt });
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
  if (token) {
    await connectDb();
    await Session.deleteOne({ tokenHash: hashToken(token) });
  }
  jar.delete(SESSION_COOKIE);
}

/** Logs the user out everywhere except the current browser. */
export async function endOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  await Session.deleteMany({ user: userId, tokenHash: { $ne: hashToken(token) } });
}

export async function getUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  await connectDb();
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;
  const user = await User.findById(session.user).lean();
  if (!user) return null;
  return {
    id: String(user._id),
    userName: user.userName,
    displayName: user.displayName,
    bio: user.bio ?? "",
    isAdmin: env("admin").ADMIN_USERNAMES.includes(user.userName),
  };
}

export async function requireUser() {
  const user = await getUser();
  if (!user) throw new ApiError(401, "Log in to continue.");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.isAdmin) throw new ApiError(403, "Only admins can do this.");
  return user;
}
