import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Redis } from "ioredis";
import { Server, type Socket } from "socket.io";
import type { z } from "zod";
import { Party } from "@/server/models/party";
import { verifyTicket } from "@/server/realtime-ticket";
import { isEpisodeAvailable } from "@/shared/availability";
import {
  type Ack, chatInput, type ClientEvents, controlInput, joinInput, memberInput, type PartyInfo,
  type PartyMember, type ServerEvents,
} from "@/shared/party";
import { PartyStore } from "./store.ts";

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
};

/** An error whose message is meant for the user. */
class PartyError extends Error {}

export function createRealtimeServer({
  redis,
  allowedOrigins,
  maxMembers,
  pauseAfterMs = 10_000,
  endAfterMs = 10 * 60_000,
  beatMs = 10_000,
}: RealtimeOptions) {
  const store = new PartyStore(redis);
  const subscriber = redis.duplicate();
  /** A server that crashes sends no goodbye, so silence this long also counts as gone. */
  const goneMs = beatMs * 3;

  /** Work nobody waits for. It is tracked, so a shutdown can let it finish. */
  const pending = new Set<Promise<void>>();
  function inBackground(work: Promise<unknown>) {
    const task = work
      .then(() => {}, (error: unknown) => console.error("Background work failed:", error))
      .finally(() => pending.delete(task));
    pending.add(task);
  }

  const http = createServer(async (request, response) => {
    if (request.url !== "/health") return response.writeHead(404).end();
    const healthy = await redis.ping().then(() => true, () => false);
    response.writeHead(healthy ? 200 : 503).end(healthy ? "ok" : "redis unavailable");
  });

  const io = new Server<ClientEvents, ServerEvents, Record<string, never>, SocketData>(http, {
    adapter: createAdapter(redis, subscriber),
    // WebSocket only: any server can take any connection, without sticky sessions.
    transports: ["websocket"],
    maxHttpBufferSize: 10_000,
    allowRequest: (request, done) => done(null, allowedOrigins.includes(request.headers.origin ?? "")),
  });

  io.use(async (socket, next) => {
    try {
      socket.data.user = await verifyTicket(String(socket.handshake.auth.ticket ?? ""));
      next();
    } catch {
      next(new Error("Your login expired. Reload the page."));
    }
  });

  async function openParty(code: string) {
    if (await store.exists(code)) return;
    const record = await Party.findOne({ code }).lean();
    if (!record) throw new PartyError("This party has ended, or the link is wrong.");
    const info: PartyInfo = {
      code,
      isPublic: record.isPublic,
      type: record.mediaType,
      mediaId: record.mediaId,
      title: record.title,
      backdrop: record.backdrop ?? null,
      seasons: record.seasons.map(({ number, name, episodeCount }) => ({
        number: number ?? 0,
        name: name ?? "",
        episodeCount: episodeCount ?? 0,
      })),
      limits: record.limits.map(({ season, lastEpisode }) =>
        lastEpisode ? { season: season ?? 0, lastEpisode } : { season: season ?? 0 },
      ),
    };
    await store.create(info, String(record.host), record.season, record.episode);
    await store.schedule(code, "pause", goneMs);
  }

  async function announceMembers(code: string) {
    const members = await store.members(code);
    io.to(code).emit("party:members", members);
    await Party.updateOne({ code }, { $set: { memberCount: members.length, activeAt: new Date() } });
  }

  async function closeParty(code: string) {
    io.to(code).emit("party:closed", "ended");
    await Promise.all([store.delete(code), Party.deleteOne({ code })]);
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
      if (!(error instanceof PartyError)) console.error("Party error:", error);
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

    socket.on("clock", async (ack) => {
      if (typeof ack === "function") ack(await store.now().catch(() => Date.now()));
    });

    socket.on("party:join", (input, ack) =>
      answer(ack, async () => {
        const { code } = read(joinInput, input);
        if (!(await store.allow("join", user.id, 30, 60))) throw new PartyError("Too many tries. Wait a minute.");
        if (socket.data.code && socket.data.code !== code) {
          await socket.leave(socket.data.code);
          await leave(socket);
        }
        await openParty(code);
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
        await announceMembers(code);
        return { snapshot };
      }),
    );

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
            throw new PartyError("Our server doesn't have that episode.");
          }
        }
        const state = await store.control(code, user.id, control);
        if (!state) throw new PartyError("Only the host controls the video.");
        socket.to(code).emit("party:state", state);
        if (season && episode && (season !== party.season || episode !== party.episode)) {
          await Party.updateOne({ code }, { $set: { season, episode } });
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
        const result = await store.handover(code, user.id, userId);
        if (result === "not-host") throw new PartyError("Only the host can do this.");
        if (result === "not-here") throw new PartyError("That person already left.");
        const next = (await store.members(code)).find((member) => member.id === userId);
        await Promise.all([
          store.schedule(code, "pause", goneMs),
          Party.updateOne({ code }, { $set: { host: userId, hostName: next?.name ?? "Host" } }),
        ]);
        io.to(code).emit("party:host", userId);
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
      if (!(await store.exists(code))) continue;
      if (what === "end") {
        await closeParty(code);
        continue;
      }
      const state = await store.pause(code);
      if (state) io.to(code).emit("party:state", state);
      await store.schedule(code, "end", endAfterMs);
    }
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
