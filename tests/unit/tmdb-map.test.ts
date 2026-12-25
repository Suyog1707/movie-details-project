import { expect, test } from "vitest";
import { toCards, toDetails } from "@/server/tmdb/map";

test("cards drop people, repeats and entries without a poster", () => {
  const cards = toCards([
    { id: 1, media_type: "movie", title: "A", poster_path: "/a.jpg", release_date: "2024-05-01", vote_average: 7.26 },
    { id: 1, media_type: "movie", title: "A again", poster_path: "/a.jpg" },
    { id: 1, media_type: "tv", name: "Same id, a show", poster_path: "/b.jpg" },
    { id: 2, media_type: "person", name: "Someone", poster_path: "/c.jpg" },
    { id: 3, media_type: "movie", title: "No poster" },
  ]);
  expect(cards.map((card) => `${card.type}:${card.id}`)).toEqual(["movie:1", "tv:1"]);
  expect(cards[0]).toMatchObject({ title: "A", year: "2024", rating: 7.3 });
});

test("details survive a title with almost no data", () => {
  const details = toDetails({ id: 9, name: "Bare" }, "tv");
  expect(details).toMatchObject({ title: "Bare", year: "", cast: [], seasons: [], trailerKey: null, runtime: null });
});

test("details skip specials and prefer the official trailer", () => {
  const details = toDetails(
    {
      id: 9,
      seasons: [
        { season_number: 0, name: "Specials", episode_count: 3 },
        { season_number: 1, name: "Season 1", episode_count: 8 },
      ],
      videos: {
        results: [
          { key: "fan", site: "YouTube", type: "Trailer", official: false },
          { key: "real", site: "YouTube", type: "Trailer", official: true },
        ],
      },
    },
    "tv",
  );
  expect(details.seasons).toHaveLength(1);
  expect(details.trailerKey).toBe("real");
});
