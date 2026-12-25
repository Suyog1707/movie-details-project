import { io, type Socket } from "socket.io-client";
import type { PlayerCommand, PlayerEvent } from "@/features/player/messages";
import { request, RequestError } from "@/lib/fetcher";
import { REALTIME_URL } from "@/shared/config";
import type { ChatMessage, ClientEvents, CloseReason, PartyInfo, PartyMember, PartySnapshot, PlaybackState, ServerEvents } from "@/shared/party";
import type { MediaType } from "@/shared/types";
import { PartySync, type SyncView } from "./sync";

const ANSWER_MS = 8000;
const RETRY_MS = 3000;
const CLOCK_EVERY_MS = 60_000;
const CHAT_KEEP = 200;

export type RoomState = {
  phase: "joining" | "open" | "closed" | "failed";
  online: boolean;
  closeReason?: CloseReason;
  error?: string;
  info?: PartyInfo;
  hostId: string;
  season?: number;
  episode?: number;
  members: PartyMember[];
  messages: ChatMessage[];
  view: SyncView;
};

export const emptyRoom: RoomState = {
  phase: "joining",
  online: false,
  hostId: "",
  members: [],
  messages: [],
  view: { frame: null, status: "in-sync" },
};

type Answer<T> = ({ ok: true } & T) | { ok: false; message: string };

/** One viewer's live connection to a party. It reconnects and rejoins by itself. */
export class PartyConnection {
  private readonly socket: Socket<ServerEvents, ClientEvents>;
  private room = emptyRoom;
  private sync: PartySync | null = null;
  private media = "";
  private clockOffset = 0;
  private stopped = false;
  private retry?: ReturnType<typeof setTimeout>;
  private readonly timers: ReturnType<typeof setInterval>[];

  constructor(
    private readonly code: string,
    private readonly userId: string,
    private readonly password: string,
    private readonly onChange: (room: RoomState) => void,
    private readonly sendToPlayer: (command: PlayerCommand) => void,
  ) {
    this.socket = io(REALTIME_URL, {
      transports: ["websocket"],
      autoConnect: false,
      reconnectionDelayMax: 5000,
      auth: (done) => void this.getTicket().then((ticket) => done({ ticket })),
    });
    this.listen();
    this.socket.connect();
    this.timers = [
      setInterval(() => this.sync?.tick(), 1000),
      setInterval(() => void this.syncClock(), CLOCK_EVERY_MS),
    ];
  }

  // ---- What the room screen can do ----

  onPlayerReady = () => this.sync?.onReady();
  onPlayerEvent = (event: PlayerEvent) => this.sync?.onEvent(event);
  changeEpisode = (season: number, episode: number) => {
    this.sync?.changeEpisode(season, episode);
    this.update({ season, episode });
  };
  chat = async (text: string) => {
    if (!this.room.online) throw new Error("You're offline. Try again when the party is back.");
    return this.ask("party:chat", { text });
  };
  remove = (userId: string) => this.ask("party:remove", { userId });
  handover = (userId: string) => this.ask("party:handover", { userId });
  end = () => this.ask("party:end");
  leave = () => this.ask("party:leave");
  /** The website saves the new title, then the party server tells everyone. */
  changeVideo = async (video: { type: MediaType; id: number }) => {
    await request(`/api/parties/${this.code}`, { method: "PUT", body: video });
    await this.ask("party:video");
  };

  close() {
    this.stopped = true;
    clearTimeout(this.retry);
    this.timers.forEach(clearInterval);
    this.socket.disconnect();
  }

  // ---- Connection ----

  private update(change: Partial<RoomState>) {
    if (this.stopped) return;
    this.room = { ...this.room, ...change };
    this.onChange(this.room);
  }

  private finish(change: Partial<RoomState>) {
    this.update({ ...change, online: false });
    this.close();
  }

  private async getTicket() {
    try {
      return (await request<{ ticket: string }>("/api/realtime/ticket", { method: "POST" })).ticket;
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) {
        this.finish({ phase: "failed", error: "You're logged out. Log in and open the link again." });
      }
      return "";
    }
  }

  private listen() {
    const { socket } = this;
    socket.on("connect", () => void this.join());
    socket.on("connect_error", () => {
      this.update({ online: false });
      // The library retries a lost network by itself, but not a refused ticket.
      if (!socket.active) this.reconnectSoon();
    });
    socket.on("disconnect", () => {
      this.update({ online: false });
      if (!socket.active) this.reconnectSoon();
    });
    socket.on("party:state", (state) => {
      this.sync?.receive(state);
      this.update({ season: state.season, episode: state.episode });
    });
    socket.on("party:members", (members) => this.update({ members }));
    socket.on("party:host", (hostId) => {
      this.update({ hostId });
      this.sync?.setHost(hostId === this.userId);
    });
    socket.on("party:message", (message) => {
      this.update({ messages: [...this.room.messages, message].slice(-CHAT_KEEP) });
    });
    socket.on("party:video", ({ info, state }) => {
      this.startSync(info, state, this.room.hostId === this.userId);
      this.update({ info, season: state.season, episode: state.episode });
    });
    socket.on("party:closed", (closeReason) => this.finish({ phase: "closed", closeReason }));
  }

  private reconnectSoon() {
    if (this.stopped) return;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.socket.connect(), RETRY_MS);
  }

  private async join() {
    try {
      await this.syncClock();
      const answer = await this.ask<{ snapshot: PartySnapshot }>("party:join", {
        code: this.code,
        ...(this.password ? { password: this.password } : {}),
      });
      if (this.stopped) return;
      this.open(answer.snapshot);
    } catch (error) {
      if (this.stopped || !this.socket.connected) return;
      this.finish({ phase: "failed", error: (error as Error).message });
    }
  }

  private open({ info, hostId, state, members, messages }: PartySnapshot) {
    this.update({
      phase: "open", online: true, info, hostId, members, messages, season: state.season, episode: state.episode,
    });
    const isHost = hostId === this.userId;
    // The host may have changed the title while we were away.
    if (this.sync && this.media === `${info.type}:${info.mediaId}`) {
      this.sync.rejoin(state, isHost);
      // A host who changed the episode while offline is ahead of the server.
      return this.update(this.sync.episode);
    }
    this.startSync(info, state, isHost);
  }

  private startSync(info: PartyInfo, state: PlaybackState, isHost: boolean) {
    this.media = `${info.type}:${info.mediaId}`;
    this.sync = new PartySync({ type: info.type, id: info.mediaId }, state, isHost, {
      now: this.now,
      send: this.sendToPlayer,
      control: (input) => {
        // While offline this is dropped. The current state is sent again after rejoining.
        if (this.socket.connected) this.ask("party:control", input).catch(() => {});
      },
      onView: (view) => this.update({ view }),
    });
  }

  private now = () => performance.timeOrigin + performance.now() + this.clockOffset;

  /** Viewers' clocks can be minutes apart. The fastest of a few answers is the most exact. */
  private async syncClock() {
    let best = Infinity;
    for (let sample = 0; sample < 5 && this.socket.connected; sample++) {
      const start = performance.now();
      const serverTime = await this.socket.timeout(ANSWER_MS).emitWithAck("clock").catch(() => null);
      if (serverTime === null) return;
      const roundTrip = performance.now() - start;
      if (roundTrip >= best) continue;
      best = roundTrip;
      this.clockOffset = serverTime + roundTrip / 2 - (performance.timeOrigin + performance.now());
    }
  }

  private async ask<T = object>(event: string, ...input: unknown[]): Promise<T> {
    const socket = this.socket as unknown as Socket;
    const answer: Answer<T> = await socket
      .timeout(ANSWER_MS)
      .emitWithAck(event, ...input)
      .catch(() => ({ ok: false, message: "The party server didn't answer. Please try again." }));
    if (!answer.ok) throw new Error(answer.message);
    return answer;
  }
}
