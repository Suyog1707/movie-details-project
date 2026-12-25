/**
 * Fills parties with simulated people and measures the party server.
 *
 *   npm run load-test                 2,000 people in 200 parties, on two server copies
 *   PEOPLE=500 ROOMS=50 npm run load-test
 *
 * It starts its own servers and uses only the "cineverse_load" database and Redis number 2.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { io, type Socket } from "socket.io-client";
import { closeDb, db } from "@/server/db";
import { signTicket } from "@/server/realtime-ticket";
import { parties, users } from "@/server/schema";
import type { ClientEvents, ServerEvents } from "@/shared/party";
import { prepareTestDatabase } from "../test-database.ts";

const PEOPLE = Number(process.env.PEOPLE ?? 2000);
const ROOMS = Number(process.env.ROOMS ?? 200);
const RUN_SECONDS = Number(process.env.SECONDS_TO_RUN ?? 25);
const ORIGIN = "http://load.test";
const PORTS = [4210, 4211];
const JOIN_AT_ONCE = 100;

const env = {
  DATABASE_URL: "postgres://cineverse:cineverse@localhost:5434/cineverse_load",
  REDIS_URL: "redis://localhost:6390/2",
  REALTIME_TICKET_SECRET: "load-test-only-secret-load-test-only-secret",
  ALLOWED_ORIGINS: ORIGIN,
};
Object.assign(process.env, env);

type Client = Socket<ServerEvents, ClientEvents>;
type Answer = { ok: boolean; message?: string };

const ask = (client: Client, event: string, ...input: unknown[]): Promise<Answer> =>
  (client as unknown as Socket).timeout(10_000).emitWithAck(event, ...input).catch(() => ({ ok: false, message: "no answer" }));

function summary(values: number[]) {
  const sorted = values.sort((a, b) => a - b);
  const at = (share: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN);
  return `half within ${at(0.5)} ms, 95% within ${at(0.95)} ms, 99% within ${at(0.99)} ms, slowest ${at(1)} ms`;
}

await prepareTestDatabase(env.DATABASE_URL);
const servers = PORTS.map((port) =>
  spawn(process.execPath, ["--import", "tsx", "realtime/index.ts"], {
    env: { ...process.env, REALTIME_PORT: String(port) },
    stdio: ["ignore", "ignore", "inherit"],
  }),
);
process.on("exit", () => servers.forEach((server) => server.kill()));

const usage = () =>
  servers.map(({ pid }) => {
    const status = readFileSync(`/proc/${pid}/status`, "utf8");
    const cpu = readFileSync(`/proc/${pid}/stat`, "utf8").split(" ");
    return { memoryMb: Math.round(Number(status.match(/VmRSS:\s+(\d+)/)?.[1]) / 1024), cpuTicks: Number(cpu[13]) + Number(cpu[14]) };
  });

for (const port of PORTS) {
  for (let tries = 0; ; tries++) {
    if (await fetch(`http://localhost:${port}/health`).then((r) => r.ok, () => false)) break;
    if (tries > 60) throw new Error(`The server on port ${port} did not start`);
    await wait(250);
  }
}

const run = Math.random().toString(36).replace(/[^a-z2-9]/g, "").slice(0, 5).padEnd(5, "x");
const letters = "abcdefghij";
const codeOf = (room: number) => run + String(room).padStart(5, "0").replace(/\d/g, (digit) => letters[Number(digit)]!);
const idOf = (person: number) => `00000000-0000-4000-8000-${person.toString(16).padStart(12, "0")}`;

await db().insert(users).values(
  Array.from({ length: ROOMS }, (_, room) => ({
    id: idOf(room), userName: `person_${room}`, displayName: `Person ${room}`, passwordHash: "x",
  })),
);
await db().insert(parties).values(
  Array.from({ length: ROOMS }, (_, room) => ({
    code: codeOf(room), hostId: idOf(room), hostName: `Person ${room}`, isPublic: false,
    mediaType: "movie" as const, mediaId: 1, title: "Load test",
  })),
);

const clients: Client[] = [];
const joinTimes: number[] = [];
const failures = new Map<string, number>();
const fail = (reason: string) => failures.set(reason, (failures.get(reason) ?? 0) + 1);
/** Every change gets its own position, so each arrival can be matched to when it was sent. */
const sentAt = new Map<string, number>();
const delays: number[] = [];
let dropped = 0;

async function join(person: number) {
  const room = person % ROOMS;
  const started = performance.now();
  const client: Client = io(`http://localhost:${PORTS[Math.floor(person / ROOMS) % PORTS.length]}`, {
    transports: ["websocket"], forceNew: true, reconnection: false,
    auth: { ticket: await signTicket({ id: idOf(person), name: `Person ${person}` }) },
    extraHeaders: { origin: ORIGIN },
  });
  clients[person] = client;
  const connected = await new Promise<boolean>((resolve) => {
    client.once("connect", () => resolve(true));
    client.once("connect_error", () => resolve(false));
  });
  if (!connected) return fail("could not connect");
  client.on("party:state", (state) => {
    const sent = sentAt.get(`${room}:${state.position}`);
    if (sent !== undefined) delays.push(performance.now() - sent);
  });
  client.on("disconnect", () => {
    if (!finishing) dropped++;
  });
  const answer = await ask(client, "party:join", { code: codeOf(room) });
  if (answer.ok) joinTimes.push(performance.now() - started);
  else fail(answer.message ?? "join refused");
}

let finishing = false;
console.log(`Joining ${PEOPLE} people to ${ROOMS} parties on ${PORTS.length} servers...`);
const joinStarted = performance.now();
for (let first = 0; first < PEOPLE; first += JOIN_AT_ONCE) {
  await Promise.all(Array.from({ length: Math.min(JOIN_AT_ONCE, PEOPLE - first) }, (_, index) => join(first + index)));
}
const joinSeconds = (performance.now() - joinStarted) / 1000;

console.log(`Playing for ${RUN_SECONDS} seconds...`);
const before = usage();
const playStarted = performance.now();
let changes = 0;
let expected = 0;
let position = 0;
await Promise.all(
  Array.from({ length: ROOMS }, async (_, room) => {
    await wait(Math.random() * 2000);
    while (performance.now() - playStarted < RUN_SECONDS * 1000) {
      const at = ++position;
      sentAt.set(`${room}:${at}`, performance.now());
      const answer = await ask(clients[room]!, "party:control", { paused: at % 7 === 0, position: at });
      if (answer.ok) {
        changes++;
        expected += Math.floor((PEOPLE - 1 - room) / ROOMS);
      } else fail(answer.message ?? "control refused");
      // Real hosts report every 5 seconds. This is busier, as if many were pausing and jumping.
      await wait(2000);
    }
  }),
);
await wait(1500);
const seconds = (performance.now() - playStarted) / 1000;
const after = usage();
finishing = true;

console.log(`
People connected     ${joinTimes.length} of ${PEOPLE}, in ${joinSeconds.toFixed(1)} s
Time to join         ${summary(joinTimes)}
Host changes sent    ${changes} (${(changes / seconds).toFixed(0)} each second)
Changes received     ${delays.length} of ${expected}
Host to member       ${summary(delays)}
Lost connections     ${dropped}
Failures             ${failures.size ? JSON.stringify(Object.fromEntries(failures)) : "none"}
Server memory        ${after.map((item) => `${item.memoryMb} MB`).join(" and ")}
Server processor     ${after.map((item, index) => `${(((item.cpuTicks - before[index]!.cpuTicks) / 100 / seconds) * 100).toFixed(0)}%`).join(" and ")} of one core`);

// Hosts end their parties, which also removes the test records.
await Promise.all(Array.from({ length: ROOMS }, (_, room) => ask(clients[room]!, "party:end")));
clients.forEach((client) => client.disconnect());
await closeDb();
process.exit(failures.size || dropped || delays.length < expected ? 1 : 0);
