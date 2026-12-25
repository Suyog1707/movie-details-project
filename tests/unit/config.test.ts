import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test.each([
  "https://player.example.com",
  "https://player.example.com/",
  "https://player.example.com/movie/1001?color=FF0000",
  "player.example.com",
])("the player address may be pasted as %s", async (address) => {
  vi.stubEnv("NEXT_PUBLIC_PLAYER_ORIGIN", address);
  vi.resetModules();
  expect((await import("@/shared/config")).PLAYER_ORIGIN).toBe("https://player.example.com");
});
