import { beforeEach, describe, expect, test } from "vitest";
import { PartySync, type SyncView } from "@/features/party/sync";
import type { PlayerCommand, PlayerEvent } from "@/features/player/messages";
import { type HostControl, type PlaybackState, positionAt } from "@/shared/party";

let clock = 0;
let seq = 0;
beforeEach(() => {
  clock = 1_000_000;
  seq = 0;
});

/** A stand-in for the iframe that behaves like a browser video. */
class FakePlayer {
  paused = true;
  time = 0;
  frame: SyncView["frame"] = null;
  status = "";
  loads = 0;
  commands: PlayerCommand[] = [];
  controls: HostControl[] = [];
  /** How long each load takes before the picture moves. */
  bufferMs = 0;
  private bufferedAt = 0;
  sync: PartySync;
  private queue: (() => void)[] = [];

  constructor(state: PlaybackState, host: boolean, private readonly supportsCommands: boolean) {
    this.sync = new PartySync({ type: state.season ? "tv" : "movie", id: 7 }, state, host, {
      now: () => clock,
      send: (command) => this.obey(command),
      control: (input) => this.controls.push(input),
      onView: (view) => this.show(view),
    });
    this.flush();
  }

  private emit(event: PlayerEvent["event"]) {
    const id = this.frame?.id;
    const time = this.time;
    this.queue.push(() => {
      if (this.frame?.id === id) this.sync.onEvent({ event, currentTime: time, duration: 5400 });
    });
  }

  private flush() {
    while (this.queue.length) this.queue.shift()!();
  }

  private show(view: SyncView) {
    this.status = view.status;
    if (view.frame?.id === this.frame?.id) return;
    this.frame = view.frame;
    this.paused = true;
    if (!view.frame) return;
    this.loads++;
    const url = new URL(view.frame.src);
    this.time = Number(url.searchParams.get("progress") ?? 0);
    this.bufferedAt = clock + this.bufferMs;
    const id = view.frame.id;
    this.queue.push(() => {
      if (this.frame?.id !== id) return;
      if (this.supportsCommands) this.sync.onReady();
      if (url.searchParams.get("autoplay")) this.click("play");
    });
  }

  private obey(command: PlayerCommand) {
    this.commands.push(command);
    if (command.command === "seek") {
      this.time = command.time;
      this.emit("timeupdate");
    }
    if (command.command === "play" || command.command === "pause") this.set(command.command);
  }

  private set(action: "play" | "pause") {
    if (this.paused === (action === "pause")) return;
    this.paused = action === "pause";
    this.emit(action);
  }

  /** The viewer uses the player's own buttons. */
  click(action: "play" | "pause") {
    this.set(action);
    this.flush();
  }

  drag(time: number) {
    this.time = time;
    this.emit("timeupdate");
    this.flush();
  }

  step(ms: number) {
    if (!this.paused && this.frame && clock >= this.bufferedAt) {
      this.time += ms / 1000;
      this.emit("timeupdate");
    }
    if (clock % 1000 === 0) this.sync.tick();
    this.flush();
  }

  receive(state: PlaybackState) {
    this.sync.receive(state);
    this.flush();
  }
}

function run(seconds: number, ...players: FakePlayer[]) {
  for (let step = 0; step < seconds * 4; step++) {
    clock += 250;
    players.forEach((player) => player.step(250));
  }
}

const state = (paused: boolean, position: number, extra = {}): PlaybackState => ({ paused, position, at: clock, seq: ++seq, ...extra });
const target = (current: PlaybackState) => positionAt(current, clock);

describe.each([
  ["a player with commands", true],
  ["a player without commands", false],
])("member, %s", (_name, commands) => {
  function follow(initial: PlaybackState) {
    const player = new FakePlayer(initial, false, commands);
    run(9, player);
    return player;
  }
  /** Without commands, "paused by the host" means the player is taken away. */
  const stopped = (player: FakePlayer) => (commands ? player.paused : player.frame === null);

  test("joins at the host's position and stays there without more corrections", () => {
    const playing = state(false, 100);
    const player = follow(playing);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
    const { loads } = player;
    const sent = player.commands.length;
    run(30, player);
    expect(player.loads).toBe(loads);
    expect(player.commands.length).toBe(sent);
    expect(player.status).toBe("in-sync");
  });

  test("follows pause, play and jumps", () => {
    const player = follow(state(false, 100));
    player.receive(state(true, 110));
    expect(stopped(player)).toBe(true);
    expect(player.status).toBe("host-paused");
    const playing = state(false, 110);
    player.receive(playing);
    run(5, player);
    expect(player.paused).toBe(false);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
    const jumped = state(false, 900);
    player.receive(jumped);
    run(5, player);
    expect(Math.abs(player.time - target(jumped))).toBeLessThan(1.5);
    expect(player.status).toBe("in-sync");
  });

  test("their own pause is respected, and play jumps to where the host is now", () => {
    const playing = state(false, 100);
    const player = follow(playing);
    player.click("pause");
    expect(player.status).toBe("self-paused");
    run(20, player);
    expect(player.paused).toBe(true);
    expect(target(playing) - player.time).toBeGreaterThan(18);
    player.click("play");
    run(4, player);
    expect(player.paused).toBe(false);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
    expect(player.status).toBe("in-sync");
  });

  test("play while the host is paused goes to the host's position and waits", () => {
    const player = follow(state(false, 100));
    player.click("pause");
    player.receive(state(true, 300));
    expect(player.status).toBe("self-paused");
    player.click("play");
    expect(stopped(player)).toBe(true);
    if (commands) expect(player.time).toBe(300);
    expect(player.status).toBe("host-paused");
    const playing = state(false, 300);
    player.receive(playing);
    run(4, player);
    expect(player.paused).toBe(false);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
  });

  test("nothing the host does starts a video the member paused", () => {
    const player = follow(state(false, 100));
    player.click("pause");
    for (const change of [state(true, 200), state(false, 200), state(false, 800)]) {
      player.receive(change);
      run(3, player);
      expect(player.paused).toBe(true);
      expect(player.status).toBe("self-paused");
    }
    const last = state(false, 1000);
    player.receive(last);
    player.click("play");
    run(4, player);
    expect(Math.abs(player.time - target(last))).toBeLessThan(1.5);
  });

  test("a new episode loads but stays paused for a member who paused", () => {
    const player = follow(state(false, 100, { season: 1, episode: 1 }));
    player.click("pause");
    player.receive(state(false, 0, { season: 1, episode: 2 }));
    run(3, player);
    expect(player.frame?.src).toContain("/tv/7/1/2");
    expect(player.paused).toBe(true);
    expect(player.status).toBe("self-paused");
  });

  test("dragging their own seek bar snaps back", () => {
    const playing = state(false, 100);
    const player = follow(playing);
    player.drag(2000);
    run(5, player);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
  });

  test("coming back after the host changed the episode loads the new one", () => {
    const player = follow(state(false, 100, { season: 1, episode: 1 }));
    const next = state(false, 40, { season: 1, episode: 2 });
    player.sync.rejoin(next, false);
    run(5, player);
    expect(player.frame?.src).toContain("/tv/7/1/2");
    expect(Math.abs(player.time - target(next))).toBeLessThan(1.5);
  });

  test("a slow connection is given time to load, and still gets in step", () => {
    const player = follow(state(true, 0));
    player.bufferMs = 5000;
    const playing = state(false, 100);
    player.receive(playing);
    const { loads } = player;
    run(60, player);
    expect(player.loads - loads).toBeLessThanOrEqual(3);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
  });

  test("a quick pause and play by the host is not taken for the member's own pause", () => {
    const player = follow(state(false, 100));
    player.sync.receive(state(true, 109));
    const playing = state(false, 109);
    player.receive(playing);
    run(5, player);
    expect(player.status).toBe("in-sync");
    expect(player.paused).toBe(false);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
  });

  test("old messages are ignored", () => {
    const old = state(true, 5);
    const playing = state(false, 100);
    const player = follow(playing);
    player.receive(old);
    expect(player.paused).toBe(false);
  });

  test("reaching the end does not start over", () => {
    const player = follow(state(false, 5389.5));
    player.sync.onEvent({ event: "pause", currentTime: 5400, duration: 5400 });
    player.paused = true;
    player.time = 5400;
    player.sync.onEvent({ event: "ended", currentTime: 5400, duration: 5400 });
    const { loads } = player;
    run(12, player);
    expect(player.loads).toBe(loads);
    expect(player.paused).toBe(true);
    expect(player.status).not.toBe("self-paused");
  });
});

describe("host", () => {
  const last = (player: FakePlayer) => player.controls.at(-1);

  test("play, pause and jumps are reported, and normal playing only every 5 seconds", () => {
    const player = new FakePlayer(state(true, 0), true, true);
    player.click("play");
    expect(last(player)).toMatchObject({ paused: false, position: 0 });
    player.controls = [];
    run(20, player);
    expect(player.controls.length).toBeGreaterThanOrEqual(3);
    expect(player.controls.length).toBeLessThanOrEqual(5);
    player.drag(600);
    expect(last(player)).toMatchObject({ paused: false, position: 600 });
    player.click("pause");
    expect(last(player)).toMatchObject({ paused: true, position: 600 });
    player.drag(610);
    expect(last(player)).toMatchObject({ paused: true, position: 610 });
  });

  test("a buffering host pauses the party until the video moves again", () => {
    const player = new FakePlayer(state(true, 0), true, true);
    player.click("play");
    run(2, player);
    for (let second = 0; second < 5; second++) {
      clock += 1000;
      player.sync.tick();
    }
    expect(last(player)).toMatchObject({ paused: true });
    run(1, player);
    expect(last(player)).toMatchObject({ paused: false });
  });

  test("a new episode starts paused for the party until the host's video runs", () => {
    const player = new FakePlayer(state(true, 0, { season: 1, episode: 1 }), true, true);
    player.sync.changeEpisode(1, 2);
    expect(player.controls[0]).toEqual({ paused: true, position: 0, season: 1, episode: 2 });
    run(1, player);
    expect(last(player)).toMatchObject({ paused: false, season: 1, episode: 2 });
  });

  test("after a reconnect the host's own video wins", () => {
    const player = new FakePlayer(state(true, 0), true, true);
    player.click("play");
    run(8, player);
    player.controls = [];
    player.sync.rejoin(state(true, 3), true);
    expect(last(player)).toMatchObject({ paused: false });
    expect(last(player)!.position).toBeGreaterThan(7);
  });

  test("a member who becomes host leads, and the old host follows", () => {
    const playing = state(false, 100);
    const player = new FakePlayer(playing, false, true);
    run(4, player);
    player.click("pause");
    player.sync.setHost(true);
    run(3, player);
    expect(player.paused).toBe(false);
    expect(Math.abs(player.time - target(playing))).toBeLessThan(1.5);
    expect(player.controls.length).toBeGreaterThan(0);
    player.sync.setHost(false);
    player.receive(state(true, 50));
    expect(player).toMatchObject({ paused: true, time: 50, status: "host-paused" });
  });
});
