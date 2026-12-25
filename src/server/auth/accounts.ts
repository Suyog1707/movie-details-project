import { eq, sql } from "drizzle-orm";
import { ApiError } from "../api-error";
import { db } from "../db";
import { users } from "../schema";
import { hashPassword, verifyPassword } from "./password";

// Checked when the username is unknown, so both cases take the same time.
const dummyHash = hashPassword("no-such-account");

export async function registerAccount({
  userName,
  displayName,
  password,
}: {
  userName: string;
  displayName: string;
  password: string;
}) {
  const [user] = await db()
    .insert(users)
    .values({ userName, displayName, passwordHash: await hashPassword(password) })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!user) throw new ApiError(409, "That username is taken.", { userName: "Username is taken" });
  return user.id;
}

/** Returns the user id when the password is right. */
export async function checkCredentials(userName: string, password: string) {
  const [user] = await db()
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(sql`lower(${users.userName})`, userName.toLowerCase()));
  const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  return user && matches ? user.id : null;
}

export async function setPassword(userId: string, password: string) {
  await db().update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, userId));
}
