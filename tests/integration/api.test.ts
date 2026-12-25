import { afterAll, describe, expect, test } from "vitest";
import { DrizzleQueryError } from "drizzle-orm";
import { z } from "zod";
import { POST as logIn } from "@/app/api/auth/login/route";
import { api, publicApi, readJson } from "@/server/api";
import { closeDb } from "@/server/db";
import { loggable } from "@/server/log";

afterAll(closeDb);

const SITE = "http://localhost:3200";
const send = (ip: string, options: RequestInit = {}) =>
  new Request(`${SITE}/api/test`, { ...options, headers: { "x-real-ip": ip, host: "localhost:3200", origin: SITE } });
const echo = api(async (request) => readJson(request, z.object({ text: z.string().max(100) })));
const post = (body: string) => echo(send("10.0.0.1", { method: "POST", body }), undefined);

describe("what a request may contain", () => {
  test("only the expected type: MongoDB or SQL tricks are refused before the database", async () => {
    expect((await post('{"text":"hello"}')).status).toBe(200);
    for (const body of ['{"text":{"$ne":null}}', '{"text":["a"]}', "{}", "null", "nonsense", "", '{"text":"a\\u0000b"}']) {
      expect((await post(body)).status).toBe(400);
    }
  });

  test("a huge body is refused", async () => {
    expect((await post(JSON.stringify({ text: "x".repeat(100_000) }))).status).toBe(413);
  });

  test("changes from another website are refused", async () => {
    const request = new Request(`${SITE}/api/test`, {
      method: "POST", body: '{"text":"a"}', headers: { host: "localhost:3200", origin: "http://evil.example" },
    });
    expect((await echo(request, undefined)).status).toBe(403);
  });
});

describe("guessing passwords", () => {
  const login = (ip: string) =>
    logIn(send(ip, { method: "POST", body: JSON.stringify({ userName: "Some_Owner", password: "wrong" }) }), undefined);

  test("is stopped after 10 tries, without locking the owner out elsewhere", async () => {
    for (let count = 0; count < 10; count++) expect((await login("10.0.1.1")).status).toBe(401);
    expect((await login("10.0.1.1")).status).toBe(429);
    expect((await login("10.0.1.2")).status).toBe(401);
  });
});

test("a failed query does not put its values in the logs", () => {
  const error = new DrizzleQueryError("insert into users", ["secret-hash"], new Error("connection lost"));
  expect(loggable(error)).toBe("Database query failed: connection lost");
});

test("a flood from one address is refused, and others are not affected", async () => {
  const quick = api(async () => ({}));
  const answers = await Promise.all(Array.from({ length: 2200 }, () => quick(send("10.0.0.2"), undefined)));
  const refused = answers.filter((answer) => answer.status === 429);
  // A new minute can start halfway, which begins a new count.
  expect(refused.length).toBeGreaterThan(0);
  expect(refused[0]!.headers.get("retry-after")).toBeTruthy();
  expect((await quick(send("10.0.0.3"), undefined)).status).toBe(200);
});

test("public data has a lower limit, shared by all servers", async () => {
  let work = 0;
  const search = publicApi(async () => ({ work: ++work }));
  const answers = await Promise.all(Array.from({ length: 700 }, () => search(send("10.0.0.4"), undefined)));
  expect(answers.some((answer) => answer.status === 429)).toBe(true);
  expect(work).toBeLessThanOrEqual(answers.filter((answer) => answer.status === 200).length);
});
