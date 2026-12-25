import { pbkdf2Sync } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import { checkCredentials, registerAccount } from "@/server/auth/accounts";
import { RateLimit } from "@/server/models/rate-limit";
import { User } from "@/server/models/user";
import { rateLimit } from "@/server/rate-limit";
import { setupTestDb } from "./db";

beforeAll(() => setupTestDb(User, RateLimit));

describe("accounts", () => {
  test("registers, then accepts only the right password", async () => {
    const id = await registerAccount({ userName: "moviefan1", displayName: "Fan", password: "correct horse" });
    expect(await checkCredentials("moviefan1", "correct horse")).toEqual(id);
    expect(await checkCredentials("moviefan1", "wrong")).toBeNull();
    expect(await checkCredentials("nobody_here", "correct horse")).toBeNull();
  });

  test("two signups at once cannot share a username", async () => {
    const input = { userName: "samename1", displayName: "A", password: "password1" };
    const results = await Promise.allSettled([registerAccount(input), registerAccount(input)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await User.countDocuments({ userName: "samename1" })).toBe(1);
  });

  test("an old-backend password works once more and is then upgraded", async () => {
    const salt = "a1b2c3d4";
    const old = pbkdf2Sync("oldpassword", salt, 1000, 64, "sha512").toString("hex");
    await User.collection.insertOne({ userName: "olduser12", displayName: "Old", password: old, salt, refreshToken: "x" });
    expect(await checkCredentials("olduser12", "nope")).toBeNull();
    expect(await checkCredentials("olduser12", "oldpassword")).toBeTruthy();
    const raw = await User.collection.findOne({ userName: "olduser12" });
    expect(raw).not.toHaveProperty("password");
    expect(raw).not.toHaveProperty("salt");
    expect(raw).not.toHaveProperty("refreshToken");
    expect(raw?.passwordHash).toMatch(/^scrypt\$/);
    expect(await checkCredentials("olduser12", "oldpassword")).toBeTruthy();
  });

  test("password data is never selected by default", async () => {
    const user = await User.findOne({ userName: "moviefan1" }).lean();
    expect(user).not.toHaveProperty("passwordHash");
  });
});

test("rate limit blocks after the limit", async () => {
  await rateLimit("t", 2, 3600);
  await rateLimit("t", 2, 3600);
  await expect(rateLimit("t", 2, 3600)).rejects.toMatchObject({ status: 429 });
});
