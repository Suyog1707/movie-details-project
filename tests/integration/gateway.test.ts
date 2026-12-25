import type { AddressInfo } from "node:net";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pg-proxy";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { closeDb, db } from "@/server/db";
import { askGateway } from "@/server/db-gateway-client";
import * as schema from "@/server/schema";
import { createGateway } from "../../gateway/server.ts";

const SECRET = "gateway-test-secret-gateway-test-secret";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, statement_timeout: 1000 });
const gateway = createGateway({ pool, secret: SECRET });
let address = "";
const through = (secret = SECRET) => drizzle(askGateway(address, secret), { schema, casing: "snake_case" });

beforeAll(async () => {
  await new Promise<void>((resolve) => gateway.listen(0, "127.0.0.1", resolve));
  address = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`;
});
afterAll(async () => {
  gateway.closeAllConnections();
  gateway.close();
  await Promise.all([pool.end(), closeDb()]);
});

const post = (body: string, authorization = `Bearer ${SECRET}`) =>
  fetch(`${address}/query`, { method: "POST", headers: { authorization }, body });

test("gives exactly the same rows as a direct connection", async () => {
  const [user] = await through()
    .insert(schema.users)
    .values({ userName: "gateway_user", displayName: "Zoë 'quoted' 映画", passwordHash: "x" })
    .returning();
  const row = {
    userId: user!.id, mediaType: "tv", mediaId: 7, title: "T", year: "2026", poster: null, backdrop: "/b.jpg", rating: 7.5,
    season: 2, episode: null, position: 12, duration: 90, finished: false,
  } as const;
  await through().insert(schema.watchProgress).values(row);
  await through().insert(schema.titles).values({
    mediaType: "tv", mediaId: 7, title: "T", year: "", rating: 0, limits: [{ season: 1 }, { season: 2, lastEpisode: 3 }],
  });
  for (const table of [schema.users, schema.watchProgress, schema.titles]) {
    const [near, far] = await Promise.all([db().select().from(table), through().select().from(table)]);
    expect(far.length).toBeGreaterThan(0);
    expect(new Set(far.map((item) => JSON.stringify(item)))).toEqual(new Set(near.map((item) => JSON.stringify(item))));
  }
  expect(user!.createdAt).toBeInstanceOf(Date);
  expect(await through().$count(schema.users, eq(schema.users.id, user!.id))).toBe(1);
  expect(await through().select({ limits: schema.titles.limits }).from(schema.titles).orderBy(asc(schema.titles.mediaId))).toEqual([
    { limits: [{ season: 1 }, { season: 2, lastEpisode: 3 }] },
  ]);
});

test("nothing works without the secret", async () => {
  await expect(through("wrong-secret-wrong-secret-wrong-secret").select().from(schema.users)).rejects.toThrow();
  const query = JSON.stringify({ sql: "select 1", params: [], method: "all" });
  for (const authorization of ["", "Bearer ", `Bearer ${SECRET}x`, SECRET]) {
    expect((await post(query, authorization)).status).toBe(401);
  }
  expect((await fetch(`${address}/health`)).status).toBe(200);
});

test("bad requests are refused, and errors reveal nothing", async () => {
  expect((await post("not json")).status).toBe(400);
  expect((await post(JSON.stringify({ sql: "select 1", params: [{}], method: "all" }))).status).toBe(400);
  expect((await post("x".repeat(600 * 1024)).catch(() => ({ status: 413 }))).status).toBe(413);
  const failed = await post(JSON.stringify({ sql: "select * from no_such_table", params: [], method: "all" }));
  expect(failed.status).toBe(500);
  expect(await failed.text()).toBe("{}");
});

test("two statements in one request, and endless queries, are stopped", async () => {
  const run = (sql: string) => post(JSON.stringify({ sql, params: [], method: "execute" }));
  expect((await run("select 1; drop table users")).status).toBe(500);
  expect(await db().$count(schema.users)).toBeGreaterThan(0);
  const started = Date.now();
  expect((await run("select pg_sleep(20)")).status).toBe(500);
  expect(Date.now() - started).toBeLessThan(3000);
});
