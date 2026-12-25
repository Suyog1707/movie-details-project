import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import { eq } from "drizzle-orm";
import type { Redis } from "ioredis";
import { Server, type Socket } from "socket.io";
import type { z } from "zod";
import { verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import { loggable } from "@/server/log";
import { verifyTicket } from "@/server/realtime-ticket";
import { parties } from "@/server/schema";
import { isEpisodeAvailable } from "@/shared/availability";
import {
  type Ack, chatInput, type ClientEvents, controlInput, joinInput, memberInput, type PartyInfo,
  type PartyMember, type ServerEvents,
} from "@/shared/party";
import { type Deadline, PartyStore } from "./store.ts";

const CONNECTS_PER_MINUTE = 40;
/** Open connections of one person on one server. */
const PER_PERSON = 10;
/** Connections of one address that have not shown a ticket yet. A whole school may share one. */
const NEWCOMERS_PER_ADDRESS = 200;
const RETRY_DEADLINE_MS = 5000;
/** Far more than the busiest host sends. */
const FLOOD = { messages: 200, windowMs: 10_000 };

type SocketData = { user: PartyMember; code?: string };
type PartySocket = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>;

export type RealtimeOptions = {
  redis: Redis;
  allowedOrigins: string[];
  maxMembers: number;
  /** How long after the host disconnects the party pauses. */
  pauseAfterMs?: number;
  /** How long after that pause the party ends. */
  endAfterMs?: number;
  beatMs?: number;
  /** A connection that joins no party in this time is closed. */
  joinWithinMs?: number;
  /** Connections one copy accepts. More would slow the parties that already run. */
  maxConnections?: number;
};

const updateRecord = (code: string, values: Partial<typeof parties.$inferInsert>) =>
  db().update(parties).set(values).where(eq(parties.code, code));

/** What everyone in a party may know about it. */
const infoOf = (record: typeof parties.$inferSelect): PartyInfo => ({
  code: record.code,
  name: record.name ?? record.title,
  locked: record.passwordHash !== null,
  type: record.mediaType,
  mediaId: record.mediaId,
  title: record.title,
  backdrop: record.backdrop,
  seasons: record.seasons,
  limits: record.limits,
});

/** The router puts the visitor first. Without a router there is only the connection itself. */
const addressOf = (request: IncomingMessage) =>
  String(request.headers["x-forwarded-for"] ?? request.socket.remoteAddress ?? "").split(",")[0]!.trim();
const personRoom = (userId: string) => `person:${userId}`;

/** An error whose message is meant for the user. */
class PartyError extends Error {}

export function createRealtimeServer({
  redis,
  allowedOrigins,
  maxMembers,
  pauseAfterMs = 10_000,
  endAfterMs = 10 * 60_000,
  beatMs = 10_000,
  joinWithinMs = 20_000,
  maxConnections = 5000,
}: RealtimeOptions) {
  const store = new PartyStore(redis);
  // It only waits for messages, so it may wait as long as Redis is away.
  const subscriber = redis.duplicate({ maxRetriesPerRequest: null });
  /** A server that crashes sends no goodbye, so silence this long also counts as gone. */
  const goneMs = beatMs * 3;

  /** Work nobody waits for. It is tracked, so a shutdown can let it finish. */
  const pending = new Set<Promise<void>>();
  function inBackground(work: Promise<unknown>) {
    const task = work
      .then(() => {}, (error: unknown) => console.error("Background work failed:", loggable(error)))
      .finally(() => pending.delete(task));
    pending.add(task);
  }

  const http = createServer(async (request, response) => {
    if (request.url !== "/health") return response.writeHead(404).end();
    const healthy = await redis.ping().then(() => true, () => false);
    response.writeHead(healthy ? 200 : 503).end(healthy ? "ok" : "redis unavailable");
  });

  http.maxConnections = maxConnections;
  http.headersTimeout = 10_000;

  const newcomers = new Map<string, number>();

  const io = new Server<ClientEvents, ServerEvents, Record<string, never>, SocketData>(http, {
    // The prefix keeps our messages apart from other projects on the same Redis.
    adapter: createAdapter(redis, subscriber, { key: "cineverse:socket.io" }),
    // WebSocket only: any server can take any connection, without sticky sessions.
    transports: ["websocket"],
    maxHttpBufferSize: 10_000,
    connectTimeout: 10_000,
    allowRequest: (request, done) => {
      const crowded = (newcomers.get(addressOf(request)) ?? 0) >= NEWCOMERS_PER_ADDRESS;
      done(null, !crowded && allowedOrigins.includes(request.headers.origin ?? ""));
    },
  });

  /** Anyone can open a connection, so those without a ticket may not use up all the room. */
  const settled = new WeakMap<object, () => void>();
  io.engine.on("connection", (connection: PartySocket["conn"]) => {
    const address = addressOf(connection.request);
    newcomers.set(address, (newcomers.get(address) ?? 0) + 1);
    let counted = true;
    const settle = () => {
      if (!counted) return;
      counted = false;
      const left = newcomers.get(address)! - 1;
      if (left > 0) newcomers.set(address, left);
      else newcomers.delete(address);
    };
    settled.set(connection, settle);
    connection.once("close", settle);
  });

  io.use(async (socket, next) => {
    try {
      socket.data.user = await verifyTicket(String(socket.handshake.auth.ticket ?? ""));
    } catch {
      return next(new Error("Your login expired. Reload the page."));
    }
    const allowed = await store.allow("connect", socket.data.user.id, CONNECTS_PER_MINUTE, 60).catch(() => false);
    if ((io.sockets.adapter.rooms.get(personRoom(socket.data.user.id))?.size ?? 0) >= PER_PERSON) {
      return next(new Error("CineVerse is open in too many places. Close some of them."));
    }
    next(allowed ? undefined : new Error("Too many connections. Wait a minute."));
  });

  async function openParty(code: string) {
    if (await store.exists(code)) return;
    const [record] = await db().select().from(parties).where(eq(parties.code, code));
    if (!record) throw new PartyError("This party has ended, or the link is wrong.");
    await store.create(infoOf(record), record.hostId, record.season, record.episode);
    await store.schedule(code, "pause", goneMs);
  }

  /** A private party asks everyone but its host for the password. */
  async function checkPassword(code: string, userId: string, password = "") {
    const [record] = await db()
      .select({ hostId: parties.hostId, hash: parties.passwordHash })
      .from(parties)
      .where(eq(parties.code, code));
    if (!record?.hash || record.hostId === userId) return;
    if (!password) throw new PartyError("This party needs a password.");
    if (!(await store.allow("password", userId, 8, 60))) throw new PartyError("Too many tries. Wait a minute.");
    if (!(await verifyPassword(password, record.hash))) throw new PartyError("That password is wrong.");
  }

  async function handOver(code: string, from: string, to: string) {
    const result = await store.handover(code, from, to);
    if (result === "not-host") throw new PartyError("Only the host can do this.");
    if (result === "not-here") throw new PartyError("That person already left.");
    const next = (await store.members(code)).find((member) => member.id === to);
    await Promise.all([
      store.schedule(code, "pause", goneMs),
      updateRecord(code, { hostId: to, hostName: next?.name ?? "Host" }),
    ]);
    io.to(code).emit("party:host", to);
  }

  async function announceMembers(code: string) {
    const members = await store.members(code);
    io.to(code).emit("party:members", members);
    await updateRecord(code, { memberCount: members.length, activeAt: new Date() });
  }

  async function closeParty(code: string) {
    // The database goes first: if it fails, the party still exists and closing can be tried again.
    await db().delete(parties).where(eq(parties.code, code));
    await store.delete(code);
    io.to(code).emit("party:closed", "ended");
    // Disconnecting also makes sure nobody can keep writing to a closed party.
    io.in(code).disconnectSockets(true);
  }

  async function leave(socket: PartySocket) {
    const { code, user } = socket.data;
    if (!code) return;
    socket.data.code = undefined;
    const { left, wasHost } = await store.leave(code, user.id, socket.id);
    if (!left) return;
    if (wasHost) await store.schedule(code, "pause", pauseAfterMs);
    await announceMembers(code);
  }

  const currentCode = (socket: PartySocket) => {
    if (!socket.data.code) throw new PartyError("Join the party first.");
    return socket.data.code;
  };

  /** Runs one request from a client: checks the input, and always answers. */
  async function answer<T extends object | void>(ack: unknown, work: () => Promise<T>) {
    const reply: Ack = typeof ack === "function" ? (ack as Ack) : () => {};
    try {
      reply({ ok: true, ...(await work()) });
    } catch (error) {
      if (!(error instanceof PartyError)) console.error("Party error:", loggable(error));
      reply({ ok: false, message: error instanceof PartyError ? error.message : "That didn't work. Please try again." });
    }
  }

  function read<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
    const result = schema.safeParse(input);
    if (!result.success) throw new PartyError("The party server didn't understand that.");
    return result.data;
  }

  io.on("connection", (socket) => {
    const { user } = socket.data;
    settled.get(socket.conn)?.();
    void socket.join(personRoom(user.id));

    const joinTimer = setTimeout(() => {
      if (!socket.data.code) socket.disconnect(true);
    }, joinWithinMs);
    socket.once("disconnect", () => {
      clearTimeout(joinTimer);
      // A client can say goodbye and still keep the line open.
      socket.conn.close();
    });

    // Counted in memory, so a flood of messages never reaches Redis.
    const flood = { since: Date.now(), messages: 0 };
    socket.use((_event, next) => {
      const now = Date.now();
      if (now - flood.since > FLOOD.windowMs) Object.assign(flood, { since: now, messages: 0 });
      if (++flood.messages > FLOOD.messages) return socket.disconnect(true);
      next();
    });

    socket.on("clock", async (ack) => {
      if (typeof ack === "function") ack(await store.now().catch(() => Date.now()));
    });

    let joining = false;
    socket.on("party:join", (input, ack) =>
      answer(ack, async () => {
        const { code, password } = read(joinInput, input);
        if (joining) throw new PartyError("You're already joining.");
        joining = true;
        try {
          return await join(code, password);
        } finally {
          joining = false;
        }
      }),
    );
    async function join(code: string, password?: string) {
      if (!(await store.allow("join", user.id, 30, 60))) throw new PartyError("Too many tries. Wait a minute.");
      if (socket.data.code && socket.data.code !== code) {
        await socket.leave(socket.data.code);
        await leave(socket);
      }
      await openParty(code);
      await checkPassword(code, user.id, password);
      const { result, previousSocket } = await store.join(code, user, socket.id, maxMembers, goneMs);
      if (result === "gone") throw new PartyError("This party has ended.");
      if (result === "removed") throw new PartyError("The host removed you from this party.");
      if (result === "full") throw new PartyError(`This party is full (${maxMembers} people).`);
      // One tab per person. This also replaces a connection that dropped a moment ago.
      if (previousSocket && previousSocket !== socket.id) {
        io.to(previousSocket).emit("party:closed", "other-tab");
        io.in(previousSocket).disconnectSockets(true);
      }
      socket.data.code = code;
      await socket.join(code);
      const snapshot = await store.read(code);
      if (!snapshot) throw new PartyError("This party has ended.");
      if (snapshot.hostId === user.id) {
        await Promise.all([store.schedule(code, "pause", goneMs), store.cancel(code, "end")]);
      }
      if (!socket.connected) {
        // It dropped while joining, so its goodbye came too early to count.
        await leave(socket);
        throw new PartyError("The connection was lost.");
      }
      await announceMembers(code);
      return { snapshot };
    }

    // Host actions carry the user id into Redis, where the host check and the change are one step.
    socket.on("party:control", (input, ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        const control = read(controlInput, input);
        if (!(await store.allow("control", user.id, 100, 10))) throw new PartyError("Too many changes at once.");
        const party = await store.info(code);
        if (!party) throw new PartyError("This party has ended.");
        if (party.hostId !== user.id) throw new PartyError("Only the host controls the video.");
        const { season, episode } = control;
        if (party.info.type === "movie" ? season || episode : !season || !episode) {
          throw new PartyError("The party server didn't understand that.");
        }
        if (season && episode) {
          const known = party.info.seasons.find((item) => item.number === season);
          if (!known || episode > known.episodeCount || !isEpisodeAvailable(party.info.limits, season, episode)) {
            throw new PartyError("That episode doesn't exist.");
          }
        }
        const state = await store.control(code, user.id, control);
        if (!state) throw new PartyError("Only the host controls the video.");
        socket.to(code).emit("party:state", state);
        if (season && episode && (season !== party.season || episode !== party.episode)) {
          await updateRecord(code, { season, episode });
        }
      }),
    );

    socket.on("party:chat", (input, ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        const { text } = read(chatInput, input);
        if (!(await store.allow("chat", user.id, 8, 10))) throw new PartyError("Slow down a little.");
        const message = { id: randomUUID(), author: user, text, at: await store.now() };
        await store.addMessage(code, message);
        io.to(code).emit("party:message", message);
      }),
    );

    socket.on("party:remove", (input, ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        const { userId } = read(memberInput, input);
        if (userId === user.id) throw new PartyError("You can't remove yourself.");
        const { result, socketId } = await store.remove(code, user.id, userId);
        if (result === "not-host") throw new PartyError("Only the host can remove people.");
        if (result === "not-here") throw new PartyError("That person already left.");
        io.to(socketId).emit("party:closed", "removed");
        io.in(socketId).disconnectSockets(true);
        await announceMembers(code);
      }),
    );

    socket.on("party:handover", (input, ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        const { userId } = read(memberInput, input);
        await handOver(code, user.id, userId);
      }),
    );

    // Leaving for good, unlike a lost connection: the party moves to someone else, or ends.
    socket.on("party:leave", (ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        if ((await store.info(code))?.hostId === user.id) {
          const next = (await store.members(code)).find((member) => member.id !== user.id);
          if (!next) {
            socket.data.code = undefined;
            await socket.leave(code);
            return closeParty(code);
          }
          await handOver(code, user.id, next.id);
        }
        await socket.leave(code);
        await leave(socket);
      }),
    );

    socket.on("party:video", (ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        if (!(await store.allow("video", user.id, 20, 60))) throw new PartyError("Too many changes at once.");
        const [record] = await db().select().from(parties).where(eq(parties.code, code));
        if (!record) throw new PartyError("This party has ended.");
        const info = infoOf(record);
        const state = await store.video(code, user.id, info, record.season, record.episode);
        if (!state) throw new PartyError("Only the host can change the video.");
        io.to(code).emit("party:video", { info, state });
      }),
    );

    socket.on("party:end", (ack) =>
      answer(ack, async () => {
        const code = currentCode(socket);
        if ((await store.info(code))?.hostId !== user.id) throw new PartyError("Only the host can end the party.");
        await closeParty(code);
      }),
    );

    socket.on("disconnect", () => inBackground(leave(socket)));
  });

  async function beat() {
    const work = [...io.sockets.sockets.values()].map(async ({ id, data: { code, user } }) => {
      if (!code || !(await store.beat(code, user.id, id, goneMs))) return;
      await Promise.all([store.schedule(code, "pause", goneMs), store.cancel(code, "end")]);
    });
    await Promise.all(work);
  }

  async function handleDeadlines() {
    for (const { what, code } of await store.due()) {
      try {
        await handleDeadline(what, code);
      } catch (error) {
        // One party's trouble must not cost the others their turn, nor this one its deadline.
        console.error("Party deadline failed:", loggable(error));
        await store.schedule(code, what, RETRY_DEADLINE_MS).catch(() => {});
      }
    }
  }

  async function handleDeadline(what: Deadline, code: string) {
    if (!(await store.exists(code))) return;
    if (what === "end") return closeParty(code);
    const state = await store.pause(code);
    if (state) io.to(code).emit("party:state", state);
    await store.schedule(code, "end", endAfterMs);
  }

  const timers = [
    setInterval(() => inBackground(beat()), beatMs),
    setInterval(() => inBackground(handleDeadlines()), Math.min(1000, pauseAfterMs / 4)),
  ];

  return {
    http,
    io,
    async close() {
      timers.forEach(clearInterval);
      await io.close();
      await Promise.all(pending);
      await subscriber.quit();
    },
  };
}
