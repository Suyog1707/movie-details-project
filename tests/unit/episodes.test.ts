import { expect, test } from "vitest";
import { nextEpisode } from "@/shared/episodes";

const seasons = [
  { number: 1, name: "S1", episodeCount: 3 },
  { number: 2, name: "S2", episodeCount: 2 },
  { number: 4, name: "S4", episodeCount: 1 },
];

test.each([
  ["same season", [], { season: 1, episode: 1 }, { season: 1, episode: 2 }],
  ["next season", [], { season: 1, episode: 3 }, { season: 2, episode: 1 }],
  ["skips a missing season number", [], { season: 2, episode: 2 }, { season: 4, episode: 1 }],
  ["end of the show", [], { season: 4, episode: 1 }, null],
  ["stops at the last episode we have", [{ season: 1, lastEpisode: 2 }], { season: 1, episode: 2 }, null],
  ["skips a season we do not have", [{ season: 1 }, { season: 4 }], { season: 1, episode: 3 }, { season: 4, episode: 1 }],
])("%s", (_name, limits, current, expected) => expect(nextEpisode(seasons, limits, current)).toEqual(expected));
