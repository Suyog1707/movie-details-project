import { type PlayerCommand, type PlayerEvent, playerUrl } from "@/features/player/messages";
import { type HostControl, type PlaybackState, positionAt } from "@/shared/party";

export type SyncStatus = "host" | "in-sync" | "self-paused" | "host-paused" | "press-play";

export type SyncView = {
  /** The player to show. Null means the "Host paused" screen takes its place. */
  frame: { id: number; src: string } | null;
  status: SyncStatus;
};

type Effects = {
  /** Server time in milliseconds. */
  now: () => number;
  send: (command: PlayerCommand) => void;
  /** Tells the party what the host's player is doing. */
  control: (input: HostControl) => void;
  onView: (view: SyncView) => void;
};

/** Seconds a member may be off before we correct it. A reload is more visible than a seek. */
const MAX_DRIFT = { seek: 0.8, reload: 1.5 };
/** The doc has no seek event, so a jump this large in the host's time counts as one. */
const HOST_JUMP = { playing: 2, paused: 0.5 };
const HOST_REPORT_MS = 5000;
/** A host whose video stands still this long is buffering, and the party waits. */
const HOST_STALL_MS = 3000;
/** How long a player gets to say that it accepts commands. */
const READY_WAIT_MS = 5000;
const PRESS_PLAY_MS = 4000;
/** Without news of a moving picture for this long, the video is loading. */
const MOVING_MS = 1500;
/** Loading gets this long before we try something else. */
const LOADING_WAIT_MS = 30_000;
const COOLDOWN_MS = { first: 2500, longest: 20_000 };

/**
 * Keeps one viewer's player in step with the party.
 *
 * The host's player leads: its events become party state. A member's player follows that
 * state, unless the member paused it. Players without command support are followed by
 * reloading them at the right position.
 *
 * Call `tick` about once a second.
 */
export class PartySync {
  private frame: SyncView["frame"] = null;
  private frameId = 0;
  private autoplayed = false;
  private loadedAt = 0;
  /** Null until we know whether the player accepts commands. */
  private commands: boolean | null = null;
  /** This frame said it is ready for commands. */
  private ready = false;
  private player = { paused: true, ended: false, time: 0, at: 0, duration: 0, reported: false };
  private selfPaused = false;
  /** Until when each event counts as caused by our own command, not by the member's click. */
  private expected = { play: 0, pause: 0 };
  /** When the picture last moved. */
  private movedAt = 0;
  /** The next check must not wait for the video to finish loading. */
  private urgent = false;
  private nextCheck = 0;
  private cooldown = COOLDOWN_MS.first;
  /** Seconds a reload takes, learned from earlier reloads. */
  private lead = 1;
  private learning = false;
  private playWantedAt = 0;
  private reportedAt = 0;
  private stalled = false;

  constructor(
    private readonly media: { type: "movie" | "tv"; id: number },
    private state: PlaybackState,
    private isHost: boolean,
    private readonly effects: Effects,
  ) {
    this.load(!state.paused);
    this.show();
  }

  /** The state after joining again. It always wins over what we had. */
  rejoin(state: PlaybackState, isHost: boolean) {
    if (isHost && this.isHost && this.player.reported) {
      // The server may have paused the party while we were away. The host's own video leads.
      this.state = { ...this.state, seq: state.seq };
      this.report();
      return;
    }
    this.isHost = isHost;
    this.state = { ...this.state, seq: -1 };
    this.receive(state);
  }

  receive(state: PlaybackState) {
    if (state.seq <= this.state.seq) return;
    const now = this.effects.now();
    const before = this.state;
    this.state = state;
    if (before.season !== state.season || before.episode !== state.episode) {
      if (this.commands === false && state.paused && !this.selfPaused && !this.isHost) this.unload();
      else this.load(!state.paused && !this.selfPaused);
    } else {
      const jumped = Math.abs(positionAt(state, now) - positionAt(before, now)) > MAX_DRIFT.seek;
      this.follow(jumped || before.paused !== state.paused);
    }
    this.show();
  }

  setHost(isHost: boolean) {
    if (isHost === this.isHost) return;
    this.isHost = isHost;
    if (isHost) {
      const close = Math.abs(this.drift()) <= MAX_DRIFT.reload && this.player.paused === this.state.paused;
      const usable = this.frame && this.player.reported && !this.selfPaused && close;
      this.selfPaused = false;
      if (!usable) this.load(!this.state.paused);
      this.reportedAt = this.effects.now();
    } else {
      this.follow(true);
    }
    this.show();
  }

  get episode() {
    const { season, episode } = this.state;
    return { season, episode };
  }

  changeEpisode(season: number, episode: number) {
    if (!this.isHost) return;
    // Paused until the host's player really starts, so nobody runs ahead of it.
    this.state = { ...this.state, season, episode, paused: true, position: 0, at: this.effects.now() };
    this.load(true);
    this.sendControl();
    this.show();
  }

  onReady() {
    this.commands = true;
    this.ready = true;
    this.nextCheck = 0;
    if (!this.isHost) this.follow(true);
    this.show();
  }

  onEvent({ event, currentTime, duration }: PlayerEvent) {
    const now = this.effects.now();
    const before = this.player;
    // A player may report 0 before it moves to its start position.
    const starting = !before.reported && Math.abs(currentTime - before.time) > 3 && now - this.loadedAt < READY_WAIT_MS;
    if (starting && event === "timeupdate") return;
    if (event === "timeupdate" && !before.paused && currentTime > before.time) this.movedAt = now;
    this.player = {
      paused: event === "timeupdate" ? before.paused : event !== "play",
      ended: event === "ended" || (event === "timeupdate" && before.ended),
      time: currentTime,
      at: now,
      duration: duration || before.duration,
      reported: true,
    };
    if (this.isHost) this.hostEvent(event, before, now);
    else this.memberEvent(event, now);
    this.show();
  }

  tick() {
    const now = this.effects.now();
    if (this.commands === null && this.frame && now - this.loadedAt > READY_WAIT_MS) this.commands = false;
    if (this.isHost) this.hostTick(now);
    else this.follow(false);
    this.show();
  }

  // ---- Host ----

  private hostEvent(event: PlayerEvent["event"], before: typeof this.player, now: number) {
    if (event !== "timeupdate") {
      this.stalled = false;
      return this.report();
    }
    const expected = before.paused ? before.time : before.time + (now - before.at) / 1000;
    const jump = before.paused ? HOST_JUMP.paused : HOST_JUMP.playing;
    if (this.stalled || (before.reported && Math.abs(this.player.time - expected) > jump)) {
      this.stalled = false;
      this.report();
    }
  }

  private hostTick(now: number) {
    const { reported, paused, at } = this.player;
    if (!this.frame) return this.load(!this.state.paused);
    if (!reported) {
      // The party says "playing" but the host's video never started, for example after a reload.
      if (!this.state.paused && now - this.loadedAt > READY_WAIT_MS + HOST_STALL_MS) {
        this.state = { ...this.state, paused: true, position: this.player.time, at: now };
        this.sendControl();
      }
      return;
    }
    if (!paused && !this.stalled && now - at > HOST_STALL_MS) {
      this.stalled = true;
      this.report();
    } else if (now - this.reportedAt >= HOST_REPORT_MS) {
      this.report();
    }
  }

  private report() {
    const paused = this.player.paused || this.stalled;
    const position = this.stalled ? this.player.time : this.playerPosition();
    this.state = { ...this.state, paused, position, at: this.effects.now() };
    this.sendControl();
  }

  private sendControl() {
    const { paused, position, season, episode } = this.state;
    this.reportedAt = this.effects.now();
    this.effects.control({ paused, position, ...(season && episode ? { season, episode } : {}) });
  }

  // ---- Members ----

  private memberEvent(event: PlayerEvent["event"], now: number) {
    if (event === "timeupdate") return this.follow(false);
    if (event === "ended") return;
    if (now <= this.expected[event]) {
      this.expected[event] = 0;
      // Give the picture a moment to run before judging whether it is in step.
      if (event === "play") this.nextCheck = Math.max(this.nextCheck, now + 1000);
      return;
    }
    if (event === "play") {
      this.selfPaused = false;
      return this.follow(true);
    }
    // Browsers also send "pause" when a video reaches its end.
    const atEnd = this.player.duration > 0 && this.player.duration - this.player.time < 1;
    if (!this.state.paused && !atEnd) this.selfPaused = true;
  }

  /** Brings the player to where the host is. `immediately` skips the wait between corrections. */
  private follow(immediately: boolean) {
    if (this.isHost || this.selfPaused || this.commands === null) return;
    if (immediately) {
      this.urgent = true;
      this.nextCheck = 0;
      this.cooldown = COOLDOWN_MS.first;
    }
    if (this.finished()) return;
    if (this.commands) this.followWithCommands();
    else this.followWithReloads();
  }

  private followWithCommands() {
    if (!this.frame) return this.load(!this.state.paused);
    if (!this.ready) return;
    const now = this.effects.now();
    if (this.state.paused && !this.player.paused) {
      this.expect("pause", 2000);
      this.effects.send({ command: "pause" });
      this.player = { ...this.player, paused: true, time: this.playerPosition(), at: now };
    }
    this.correct(MAX_DRIFT.seek, () => {
      const time = positionAt(this.state, now);
      this.effects.send({ command: "seek", time });
      this.player = { ...this.player, time, at: now, ended: false };
    });
    if (!this.state.paused && this.player.paused) {
      this.playWantedAt ||= now;
      this.expect("play", 2000);
      this.effects.send({ command: "play" });
    }
  }

  private followWithReloads() {
    if (this.state.paused) return this.unload();
    if (!this.frame || !this.autoplayed || this.player.ended) return this.load(true);
    if (!this.player.reported) return;
    this.correct(MAX_DRIFT.reload, () => this.load(true));
  }

  /** Runs `fix` when the player is too far off, waiting longer each time it does not help. */
  private correct(limit: number, fix: () => void) {
    const now = this.effects.now();
    if (now < this.nextCheck) return;
    // A correction while the video loads would only make it load again.
    const loading = !this.player.paused && now - this.movedAt > MOVING_MS;
    const waited = now - Math.max(this.loadedAt, this.movedAt);
    if (loading && !this.urgent && waited < LOADING_WAIT_MS) return;
    this.urgent = false;
    const drift = this.drift();
    if (this.learning && !loading && this.player.reported && !this.player.paused) {
      this.lead = Math.min(8, Math.max(0, this.lead + drift));
      this.learning = false;
    }
    if (Math.abs(drift) <= limit) {
      this.cooldown = COOLDOWN_MS.first;
      return;
    }
    fix();
    this.nextCheck = now + this.cooldown;
    this.cooldown = Math.min(this.cooldown * 2, COOLDOWN_MS.longest);
  }

  private expect(event: "play" | "pause", forMs: number) {
    this.expected[event] = this.effects.now() + forMs;
  }

  // ---- Shared ----

  private load(autoplay: boolean) {
    const now = this.effects.now();
    const target = positionAt(this.state, now);
    const progress = Math.round(target + (autoplay && !this.isHost ? this.lead : 0));
    const { season, episode } = this.state;
    this.frame = {
      id: ++this.frameId,
      src: playerUrl({ ...this.media, season, episode }, { progress, autoplay }),
    };
    this.autoplayed = autoplay;
    this.loadedAt = now;
    this.ready = false;
    this.stalled = false;
    this.learning = autoplay;
    this.playWantedAt = autoplay ? now : 0;
    this.player = { paused: true, ended: false, time: progress, at: now, duration: 0, reported: false };
    this.movedAt = 0;
    this.urgent = false;
    this.expected = { play: 0, pause: 0 };
    if (autoplay) this.expect("play", 20_000);
  }

  private unload() {
    this.frame = null;
    this.player = { ...this.player, paused: true, reported: false };
    this.expected = { play: 0, pause: 0 };
  }

  private playerPosition() {
    const { paused, time, at } = this.player;
    return paused ? time : time + Math.min(1, (this.effects.now() - at) / 1000);
  }

  private drift = () => positionAt(this.state, this.effects.now()) - this.playerPosition();

  /** Both the member and the host are at the end, so playing again would start over. */
  private finished() {
    const { ended, duration } = this.player;
    return ended && positionAt(this.state, this.effects.now()) >= duration - 2;
  }

  private status(): SyncStatus {
    if (this.isHost) return "host";
    if (this.selfPaused) return "self-paused";
    if (this.state.paused) return "host-paused";
    if (!this.player.paused) this.playWantedAt = 0;
    const waiting = this.playWantedAt > 0 && this.effects.now() - this.playWantedAt > PRESS_PLAY_MS;
    return waiting && !this.finished() ? "press-play" : "in-sync";
  }

  private shown = "";
  private show() {
    const status = this.status();
    const key = `${this.frame?.id ?? 0}:${status}`;
    if (key === this.shown) return;
    this.shown = key;
    this.effects.onView({ frame: this.frame, status });
  }
}
