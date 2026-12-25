import { describe, expect, test } from "vitest";
import { isEpisodeAvailable, parseTitleLine } from "@/shared/availability";

describe("parseTitleLine", () => {
  test.each([
    ["movie 1001", { type: "movie", id: 1001, limits: [] }],
    ["  TV, 2001 ", { type: "tv", id: 2001, limits: [] }],
    ["tv 2002 2:4, 1", { type: "tv", id: 2002, limits: [{ season: 1 }, { season: 2, lastEpisode: 4 }] }],
  ])("reads %s", (line, expected) => expect(parseTitleLine(line)).toEqual(expected));

  test.each(["", "1001", "movie abc", "movie 0", "movie 1001 1", "tv 2002 1:", "tv 2002 1,1", "tv 2002 0"])(
    "rejects %j",
    (line) => expect(parseTitleLine(line)).toBeNull(),
  );
});

test("episode limits", () => {
  expect(isEpisodeAvailable([], 9, 9)).toBe(true);
  const limits = [{ season: 1 }, { season: 2, lastEpisode: 4 }];
  expect(isEpisodeAvailable(limits, 1, 50)).toBe(true);
  expect(isEpisodeAvailable(limits, 2, 4)).toBe(true);
  expect(isEpisodeAvailable(limits, 2, 5)).toBe(false);
  expect(isEpisodeAvailable(limits, 3, 1)).toBe(false);
});
