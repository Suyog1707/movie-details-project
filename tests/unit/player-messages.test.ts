import { describe, expect, test } from "vitest";
import { parsePlayerMessage, playerUrl } from "@/features/player/messages";

describe("parsePlayerMessage", () => {
  test("reads the documented event", () => {
    const text = JSON.stringify({ type: "PLAYER_EVENT", event: "timeupdate", currentTime: 184.2, duration: 5400 });
    expect(parsePlayerMessage(text)).toEqual({ kind: "event", event: "timeupdate", currentTime: 184.2, duration: 5400 });
  });
  test.each(["timestamp", "currentTime"])("reads what the player really sends, with the position as %s", (name) => {
    const data = { event: "pause", [name]: 12.5, duration: 600, type: "movie", id: "10378" };
    expect(parsePlayerMessage(JSON.stringify({ type: "PLAYER_EVENT", data }))).toEqual({
      kind: "event",
      event: "pause",
      currentTime: 12.5,
      duration: 600,
    });
  });
  test("a missing duration becomes 0", () => {
    const text = '{"type":"PLAYER_EVENT","event":"play","currentTime":1,"duration":null}';
    expect(parsePlayerMessage(text)).toMatchObject({ duration: 0 });
  });
  test("ready counts only with command support", () => {
    expect(parsePlayerMessage('{"type":"PLAYER_READY","commands":true}')).toEqual({ kind: "ready" });
    expect(parsePlayerMessage('{"type":"PLAYER_READY"}')).toBeNull();
  });
  test("the regular history message shows that the player works", () => {
    expect(parsePlayerMessage('{"type":"MEDIA_DATA","data":"{}"}')).toEqual({ kind: "alive" });
  });
  test.each([
    "not json",
    "null",
    "5",
    '{"type":"PLAYER_EVENT","event":"explode","currentTime":1,"duration":2}',
    '{"type":"PLAYER_EVENT","event":"play","currentTime":"1","duration":2}',
    '{"type":"PLAYER_EVENT","event":"play","currentTime":-4,"duration":2}',
  ])("ignores %s", (text) => expect(parsePlayerMessage(text)).toBeNull());
  test("ignores objects, because the documented format is a string", () => {
    expect(parsePlayerMessage({ type: "PLAYER_EVENT", event: "play", currentTime: 1, duration: 2 })).toBeNull();
  });
});

describe("playerUrl", () => {
  test("film with a start position", () => {
    expect(playerUrl({ type: "movie", id: 1001 }, { progress: 600.9, autoplay: true })).toBe(
      "http://localhost:4300/movie/1001?color=2E3135&progress=600&autoplay=true",
    );
  });
  test("anime episodes go by their AniList ID", () => {
    const media = { type: "tv", id: 2002, season: 2, episode: 3 } as const;
    expect(playerUrl(media, { anime: { anilistId: 3003, episode: 5 } })).toBe(
      "http://localhost:4300/anime/3003/5?color=2E3135",
    );
  });
  test("a show opened on the player gets its episode options", () => {
    const media = { type: "tv", id: 1396, season: 1, episode: 1 } as const;
    expect(playerUrl(media, { autoplay: true, episodeControls: true })).toBe(
      "http://localhost:4300/tv/1396/1/1?color=2E3135&autoplay=true&nextEpisode=true&episodeSelector=true&autoplayNextEpisode=true",
    );
  });
  test("episode, with zero progress left out", () => {
    expect(playerUrl({ type: "tv", id: 2002, season: 2, episode: 3 }, { progress: 0 })).toBe(
      "http://localhost:4300/tv/2002/2/3?color=2E3135",
    );
  });
});
