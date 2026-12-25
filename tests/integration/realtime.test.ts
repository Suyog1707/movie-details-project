import type { AddressInfo } from "node:net";
import { Redis } from "ioredis";
import mongoose from "mongoose";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { Party } from "@/server/models/party";
import { signTicket } from "@/server/realtime-ticket";
import { type ClientEvents, type PartySnapshot, type PlaybackState, positionAt, type ServerEvents } from "@/shared/party";
import { createRealtimeServer } from "../../realtime/server.ts";
import { setupTestDb } from "./db";

type Client = Socket<ServerEvents, ClientEvents>;
type Answer = { ok: boolean; message?: string; snapshot?: PartySnapshot };

const redis = new Redis(process.env.REDIS_URL!);
const options = { redis, allowedOrigins: ["http://localhost:3200"], maxMembers: 3, pauseAfterMs: 400, endAfterMs: 1500, beatMs: 300 };
const servers = [createRealtimeServer(options), createRealtimeServer(options)];
const urls: string[] = [];
const clients: Client[] = [];

const HOST = { id: "a".repeat(24), name: "Hana Host" };
const FRIEND = { id: "b".repeat(24), name: "Farid Friend" };
const THIRD = { id: "c".repeat(24), name: "Tess Third" };
const FOURTH = { id: "d".repeat(24), name: "Fay Fourth" };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeAll(async () => {
  if (redis.options.db !== 1) throw new Error("Not the test Redis database");
  await redis.flushdb();
  await setupTestDb(Party);
  for (const { http } of servers) {
    await new Promise<void>((resolve) => http.listen(0, resolve));
    urls.push(`http://localhost:${(http.address() as AddressInfo).port}`);
  }
});

afterEach(() => clients.splice(0).forEach((client) => client.disconnect()));

afterAll(async () => {
  await Promise.all(servers.map((server) => server.close()));
  redis.disconnect();
  await mongoose.disconnect();
});

let made = 0;
async function makeParty(extra: object = {}) {
  const code = `party${"abcdefghij"[Math.floor(made / 10)]}${"abcdefghij"[made++ % 10]}xyz`;
  await Party.create({
    code, host: HOST.id, hostName: HOST.name, isPublic: false, mediaType: "movie", mediaId: 1001,
    title: "Salt Harbour", activeAt: new Date(), ...extra,
  });
  return code;
}

async function open(user: { id: string; name: string }, server: 0 | 1 = 0, origin = "http://localhost:3200") {
  const client: Client = connect(urls[server]!, {
    transports: ["websocket"], forceNew: true, reconnection: false,
    auth: { ticket: await signTicket(user) }, extraHeaders: { origin },
  });
  clients.push(client);
  return client;
}

const ask = (client: Client, event: string, ...args: unknown[]) =>
  (client as unknown as { timeout: (ms: number) => { emitWithAck: (...a: unknown[]) => Promise<Answer> } })
    .timeout(3000)
    .emitWithAck(event, ...args);

const next = <E extends keyof ServerEvents>(
  client: Client,
  event: E,
  matches: (value: Parameters<ServerEvents[E]>[0]) => boolean = () => true,
) =>
  new Promise<Parameters<ServerEvents[E]>[0]>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No ${event}`)), 4000);
    const socket = client as unknown as Socket;
    const listener = (value: Parameters<ServerEvents[E]>[0]) => {
      if (!matches(value)) return;
      clearTimeout(timer);
      socket.off(event as string, listener);
      resolve(value);
    };
    socket.on(event as string, listener);
  });

async function join(user: { id: string; name: string }, code: string, server: 0 | 1 = 0) {
  const client = await open(user, server);
  const answer = await ask(client, "party:join", { code });
  return { client, answer, snapshot: answer.snapshot! };
}

describe("connecting", () => {
  test("a bad ticket or another website is refused", async () => {
    const bad: Client = connect(urls[0]!, {
      transports: ["websocket"], forceNew: true, reconnection: false, auth: { ticket: "nope" },
      extraHeaders: { origin: "http://localhost:3200" },
    });
    clients.push(bad);
    await expect(new Promise((_, reject) => bad.once("connect_error", reject))).rejects.toThrow("login expired");
    const foreign = await open(HOST, 0, "http://evil.example");
    await expect(new Promise((_, reject) => foreign.once("connect_error", reject))).rejects.toThrow();
  });

  test("an unknown party gives a clear message", async () => {
    const { answer } = await join(HOST, "zzzzzzzzzz");
    expect(answer).toMatchObject({ ok: false, message: expect.stringContaining("ended") });
  });
});

describe("control", () => {
  test("the host's changes reach a friend on the other server", async () => {
    const code = await makeParty();
    const host = await join(HOST, code, 0);
    const friend = await join(FRIEND, code, 1);
    expect(friend.snapshot.hostId).toBe(HOST.id);
    const change = next(friend.client, "party:state");
    expect(await ask(host.client, "party:control", { paused: false, position: 120 })).toEqual({ ok: true });
    expect(await change).toMatchObject({ paused: false, position: 120, seq: 1 });
  });

  test("a friend's changes are refused by the server and change nothing", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    const friend = await join(FRIEND, code, 1);
    await ask(host.client, "party:control", { paused: true, position: 50 });
    const seen: PlaybackState[] = [];
    host.client.on("party:state", (state) => seen.push(state));
    const answers = await Promise.all([
      ask(friend.client, "party:control", { paused: false, position: 999 }),
      ask(friend.client, "party:end"),
      ask(friend.client, "party:remove", { userId: HOST.id }),
      ask(friend.client, "party:handover", { userId: FRIEND.id }),
    ]);
    expect(answers.map((answer) => answer.ok)).toEqual([false, false, false, false]);
    await wait(150);
    expect(seen).toEqual([]);
    const late = await join(THIRD, code);
    expect(late.snapshot.state).toMatchObject({ paused: true, position: 50 });
  });

  test("a late joiner gets the position the host is at now", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    await ask(host.client, "party:control", { paused: false, position: 300 });
    await wait(700);
    const friend = await join(FRIEND, code, 1);
    const now = await new Promise<number>((resolve) => friend.client.emit("clock", resolve));
    expect(positionAt(friend.snapshot.state, now)).toBeGreaterThan(300.6);
    expect(positionAt(friend.snapshot.state, now)).toBeLessThan(301.5);
  });

  test("only episodes on the server can be chosen", async () => {
    const seasons = [{ number: 1, name: "S1", episodeCount: 6 }, { number: 2, name: "S2", episodeCount: 4 }];
    const code = await makeParty({ mediaType: "tv", season: 1, episode: 1, seasons, limits: [{ season: 1 }, { season: 2, lastEpisode: 2 }] });
    const host = await join(HOST, code);
    const at = { paused: true, position: 0 };
    expect((await ask(host.client, "party:control", { ...at, season: 2, episode: 2 })).ok).toBe(true);
    expect((await ask(host.client, "party:control", { ...at, season: 2, episode: 3 })).ok).toBe(false);
    expect((await ask(host.client, "party:control", { ...at, season: 1, episode: 7 })).ok).toBe(false);
    expect((await ask(host.client, "party:control", at)).ok).toBe(false);
    expect((await join(FRIEND, code)).snapshot.state).toMatchObject({ season: 2, episode: 2 });
    expect(await Party.findOne({ code }).lean()).toMatchObject({ season: 2, episode: 2 });
  });

  test("broken input is refused", async () => {
    const code = await makeParty();
    const { client } = await join(HOST, code);
    for (const input of [null, {}, { paused: "no", position: 1 }, { paused: true, position: -1 }, { paused: true, position: Infinity }]) {
      expect((await ask(client, "party:control", input)).ok).toBe(false);
    }
  });
});

describe("host leaving", () => {
  test("the party pauses, resumes with the host, and ends when the host stays away", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    const friend = await join(FRIEND, code, 1);
    await ask(host.client, "party:control", { paused: false, position: 10 });
    const paused = next(friend.client, "party:state", (state) => state.paused);
    host.client.disconnect();
    const state = await paused;
    expect(state.paused).toBe(true);
    expect(state.position).toBeGreaterThan(10.3);

    const back = await join(HOST, code);
    expect(back.snapshot.state).toMatchObject({ paused: true });
    await wait(1900);
    expect((await ask(friend.client, "party:chat", { text: "still here" })).ok).toBe(true);

    const closed = next(friend.client, "party:closed");
    back.client.disconnect();
    expect(await closed).toBe("ended");
    expect(await Party.exists({ code })).toBeNull();
  });

  test("a quick reconnect does not pause anything", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    const friend = await join(FRIEND, code);
    await ask(host.client, "party:control", { paused: false, position: 10 });
    const seen: PlaybackState[] = [];
    friend.client.on("party:state", (state) => seen.push(state));
    host.client.disconnect();
    await wait(100);
    await join(HOST, code, 1);
    await wait(1200);
    expect(seen).toEqual([]);
  });
});

describe("people", () => {
  test("a full party refuses one more", async () => {
    const code = await makeParty();
    await Promise.all([join(HOST, code), join(FRIEND, code, 1), join(THIRD, code)]);
    expect((await join(FOURTH, code)).answer).toMatchObject({ ok: false, message: expect.stringContaining("full") });
  });

  test("a removed person is out, cannot write, and cannot come back", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    const friend = await join(FRIEND, code, 1);
    const closed = next(friend.client, "party:closed");
    const members = next(host.client, "party:members");
    expect((await ask(host.client, "party:remove", { userId: FRIEND.id })).ok).toBe(true);
    expect(await closed).toBe("removed");
    expect(await members).toEqual([HOST]);
    await wait(100);
    expect(friend.client.connected).toBe(false);
    expect((await join(FRIEND, code)).answer.ok).toBe(false);
  });

  test("handing over the host moves control", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    const friend = await join(FRIEND, code, 1);
    const changed = next(friend.client, "party:host");
    expect((await ask(host.client, "party:handover", { userId: FRIEND.id })).ok).toBe(true);
    expect(await changed).toBe(FRIEND.id);
    expect((await ask(host.client, "party:control", { paused: true, position: 1 })).ok).toBe(false);
    expect((await ask(friend.client, "party:control", { paused: true, position: 1 })).ok).toBe(true);
  });

  test("a second tab replaces the first", async () => {
    const code = await makeParty();
    const first = await join(HOST, code, 0);
    const closed = next(first.client, "party:closed");
    const second = await join(HOST, code, 1);
    expect(await closed).toBe("other-tab");
    expect(second.snapshot.members).toEqual([HOST]);
  });

  test("chat reaches everyone, is kept for late joiners, and is limited", async () => {
    const code = await makeParty();
    const host = await join(HOST, code);
    const friend = await join(FRIEND, code, 1);
    const heard = next(friend.client, "party:message");
    await ask(host.client, "party:chat", { text: "  Ready?  " });
    expect(await heard).toMatchObject({ text: "Ready?", author: HOST });
    expect((await join(THIRD, code)).snapshot.messages).toHaveLength(1);
    const answers = await Promise.all(Array.from({ length: 12 }, () => ask(friend.client, "party:chat", { text: "spam" })));
    expect(answers.filter((answer) => answer.ok).length).toBeLessThanOrEqual(8);
    expect((await ask(host.client, "party:chat", { text: "x".repeat(501) })).ok).toBe(false);
  });
});
