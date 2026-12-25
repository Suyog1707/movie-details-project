import { eq } from "drizzle-orm";
import { afterAll, describe, expect, test } from "vitest";
import { checkCredentials, registerAccount, setPassword } from "@/server/auth/accounts";
import { closeDb, db } from "@/server/db";
import { rateLimit, resetLimit } from "@/server/rate-limit";
import { parties, rateLimits, sessions, users } from "@/server/schema";
import { removeExpired } from "@/server/services/cleanup";
import { deleteReview, listReviews, saveReview } from "@/server/services/reviews";

afterAll(closeDb);

const register = (userName: string, displayName = "Fan") =>
  registerAccount({ userName, displayName, password: "correct horse" });

describe("accounts", () => {
  test("registers, then accepts only the right password", async () => {
    const id = await register("moviefan1");
    expect(await checkCredentials("moviefan1", "correct horse")).toBe(id);
    expect(await checkCredentials("MovieFan1", "correct horse")).toBe(id);
    expect(await checkCredentials("moviefan1", "wrong")).toBeNull();
    expect(await checkCredentials("nobody_here", "correct horse")).toBeNull();
    await setPassword(id, "a new password");
    expect(await checkCredentials("moviefan1", "correct horse")).toBeNull();
    expect(await checkCredentials("moviefan1", "a new password")).toBe(id);
  });

  test("two signups at once cannot share a username, also not with other capitals", async () => {
    const results = await Promise.allSettled([register("samename1"), register("SameName1")]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    await expect(register("samename1")).rejects.toMatchObject({ status: 409 });
  });
});

describe("SQL injection", () => {
  const ATTACKS = [
    "' OR '1'='1",
    "' OR 1=1 --",
    "moviefan2'; DROP TABLE users; --",
    "'; UPDATE users SET password_hash = ''; --",
    "' UNION SELECT id, password_hash FROM users --",
    "\\'; DELETE FROM users; --",
    "$1",
    "%",
  ];

  test.each(ATTACKS)("logging in with %s gets nowhere", async (attack) => {
    expect(await checkCredentials(attack, "correct horse")).toBeNull();
    expect(await checkCredentials("moviefan2", attack)).toBeNull();
  });

  test("attack text is stored and shown as plain text, and every table survives", async () => {
    const id = await register("moviefan2", ATTACKS[2]);
    const before = await db().$count(users);
    for (const attack of ATTACKS) {
      await saveReview(id, "movie", 1001, attack);
      expect(await listReviews("movie", 1001)).toMatchObject([{ content: attack, author: { id, name: ATTACKS[2] } }]);
    }
    await deleteReview(id, "movie", 1001);
    expect(await listReviews("movie", 1001)).toEqual([]);
    expect(await db().$count(users)).toBe(before);
    expect(await checkCredentials("moviefan2", "correct horse")).toBe(id);
  });
});

test("rate limit blocks after the limit, also with many calls at once", async () => {
  const results = await Promise.allSettled(Array.from({ length: 10 }, () => rateLimit("t", 4, 3600)));
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(4);
  await expect(rateLimit("t", 4, 3600)).rejects.toMatchObject({ status: 429 });

  for (let count = 0; count < 4; count++) await rateLimit("u", 4, 3600);
  await resetLimit("u", 3600);
  await rateLimit("u", 4, 3600);
});

test("cleaning up removes only what has expired", async () => {
  const userId = await register("cleanup_user");
  const [past, future] = [new Date(Date.now() - 1000), new Date(Date.now() + 60_000)];
  await db().insert(sessions).values([
    { tokenHash: "cleanup-old", userId, expiresAt: past },
    { tokenHash: "cleanup-new", userId, expiresAt: future },
  ]);
  await db().insert(rateLimits).values([
    { key: "cleanup-old", count: 1, expiresAt: past },
    { key: "cleanup-new", count: 1, expiresAt: future },
  ]);
  const party = { hostId: userId, hostName: "H", isPublic: false, mediaType: "movie", mediaId: 1, title: "T" } as const;
  await db().insert(parties).values([
    { ...party, code: "cleanupold", activeAt: new Date(Date.now() - 25 * 60 * 60 * 1000) },
    { ...party, code: "cleanupnew" },
  ]);
  await removeExpired();
  expect(await db().select({ hash: sessions.tokenHash }).from(sessions).where(eq(sessions.userId, userId))).toEqual([{ hash: "cleanup-new" }]);
  expect(await db().$count(rateLimits, eq(rateLimits.key, "cleanup-old"))).toBe(0);
  expect(await db().$count(rateLimits, eq(rateLimits.key, "cleanup-new"))).toBe(1);
  expect(await db().select({ code: parties.code }).from(parties).where(eq(parties.hostId, userId))).toEqual([{ code: "cleanupnew" }]);
});
