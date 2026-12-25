/**
 * A small fake TMDB with invented titles, for local work and tests without a TMDB key.
 * Start: npm run mock:tmdb
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_TMDB_PORT ?? 4400);

const MOVIE_GENRES = [
  { id: 28, name: "Action" }, { id: 35, name: "Comedy" }, { id: 18, name: "Drama" },
  { id: 878, name: "Science Fiction" }, { id: 53, name: "Thriller" }, { id: 16, name: "Animation" },
];
const TV_GENRES = [
  { id: 10759, name: "Action & Adventure" }, { id: 35, name: "Comedy" }, { id: 18, name: "Drama" },
  { id: 10765, name: "Sci-Fi & Fantasy" }, { id: 9648, name: "Mystery" },
  { id: 16, name: "Animation" },
];
const FIRST = ["Salt", "Paper", "Northern", "Quiet", "Copper", "Glass", "Seven", "Hollow", "Amber", "Last"];
const SECOND = ["Harbour", "Lanterns", "Signal", "Orchard", "Divers", "Meridian", "Cartographer", "Winter", "Radio", "Tide"];
const PEOPLE = ["Ilse Marchetti", "Tunde Okafor", "Mira Kulkarni", "Joon-ho Baek", "Petra Lindqvist", "Rafael Duarte"];

type Kind = "movie" | "tv";
const base = (kind: Kind) => (kind === "movie" ? 1001 : 2001);

function media(kind: Kind, index: number) {
  const id = base(kind) + index;
  const genres = kind === "movie" ? MOVIE_GENRES : TV_GENRES;
  const title = `${FIRST[index % 10]} ${SECOND[(index * 3 + Math.floor(index / 10)) % 10]}`;
  const date = `${2026 - (index % 12)}-0${(index % 9) + 1}-14`;
  return {
    id,
    media_type: kind,
    ...(kind === "movie" ? { title, release_date: date } : { name: title, first_air_date: date }),
    overview: `A keeper of old maps finds a mark that should not be there, and follows it to ${title}.`,
    poster_path: `/poster-${kind}-${id}.jpg`,
    backdrop_path: `/backdrop-${kind}-${id}.jpg`,
    vote_average: 5.4 + ((index * 7) % 40) / 10,
    genre_ids: [genres[index % genres.length]!.id, genres[(index + 2) % genres.length]!.id],
  };
}

const TOTAL = 90;
const all = (kind: Kind) => Array.from({ length: TOTAL }, (_, index) => media(kind, index));

function list(items: ReturnType<typeof media>[], page: number) {
  return { page, results: items.slice((page - 1) * 20, page * 20), total_pages: Math.ceil(items.length / 20) };
}

function details(kind: Kind, id: number) {
  const index = id - base(kind);
  if (index < 0 || index >= TOTAL) return null;
  const card = media(kind, index);
  const genres = kind === "movie" ? MOVIE_GENRES : TV_GENRES;
  return {
    ...card,
    tagline: "Every map leaves something out.",
    genres: genres.filter((genre) => card.genre_ids.includes(genre.id)),
    spoken_languages: [{ english_name: "English" }, { english_name: "Hindi" }],
    ...(kind === "movie"
      ? { runtime: 95 + index }
      : {
          episode_run_time: [42],
          seasons: [
            { season_number: 0, name: "Specials", episode_count: 2 },
            { season_number: 1, name: "Season 1", episode_count: 6 },
            { season_number: 2, name: "Season 2", episode_count: 4 },
          ],
        }),
    credits: {
      cast: PEOPLE.map((name, i) => ({ id: i + 1, name, character: `Role ${i + 1}`, profile_path: i % 3 ? `/person-${i}.jpg` : null })),
      crew: [{ id: 50, name: "Anneke Visser", job: "Director", profile_path: null }],
    },
    videos: { results: [{ key: "mocktrailer", site: "YouTube", type: "Trailer", official: true }] },
    images: { logos: [] },
    recommendations: list(all(kind).filter((item) => item.id !== id), 1),
    "watch/providers": { results: { IN: { rent: [{ provider_id: 3, provider_name: "Sample Store", logo_path: "/logo-3.jpg" }] } } },
  };
}

function picture(name: string) {
  const hue = [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 0);
  const wide = /backdrop|still/.test(name);
  const [w, h] = wide ? [1280, 720] : [500, 750];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="g" x2="0.6" y2="1"><stop stop-color="hsl(${hue} 45% 45%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 50% 14%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w! * 0.68}" cy="${h! * 0.35}" r="${h! * 0.18}" fill="hsl(${hue} 60% 70% / .5)"/></svg>`;
}

function answer(url: URL): unknown {
  const path = url.pathname.replace(/^\/3/, "");
  const page = Number(url.searchParams.get("page") ?? 1);
  let match: RegExpMatchArray | null;
  if ((match = path.match(/^\/trending\/(all|movie|tv)\/week$/))) {
    const mixed = all("movie").flatMap((movie, i) => [movie, media("tv", i)]);
    return list(match[1] === "all" ? mixed : all(match[1] as Kind), page);
  }
  if ((match = path.match(/^\/genre\/(movie|tv)\/list$/))) {
    return { genres: match[1] === "movie" ? MOVIE_GENRES : TV_GENRES };
  }
  if ((match = path.match(/^\/discover\/(movie|tv)$/))) {
    const genres = (url.searchParams.get("with_genres") ?? "").split(",").filter(Boolean).map(Number);
    const items = all(match[1] as Kind).filter((item) => genres.every((genre) => item.genre_ids.includes(genre)));
    if (url.searchParams.get("sort_by") === "vote_average.desc") items.sort((a, b) => b.vote_average - a.vote_average);
    return list(items, page);
  }
  if (path === "/search/multi") {
    const query = (url.searchParams.get("query") ?? "").toLowerCase();
    const items = [...all("movie"), ...all("tv")].filter((item) =>
      ("title" in item ? item.title : item.name)!.toLowerCase().includes(query),
    );
    return list(items, page);
  }
  if ((match = path.match(/^\/tv\/(\d+)\/season\/(\d+)$/))) {
    const count = { 1: 6, 2: 4 }[Number(match[2])];
    if (!count || !details("tv", Number(match[1]))) return null;
    return {
      episodes: Array.from({ length: count }, (_, i) => ({
        episode_number: i + 1,
        name: `${SECOND[i]} at dusk`,
        overview: "The search moves inland and an old friend turns up with a question.",
        still_path: `/still-${match![1]}-${match![2]}-${i + 1}.jpg`,
        air_date: `2026-02-0${i + 1}`,
        runtime: 42,
      })),
    };
  }
  if ((match = path.match(/^\/(movie|tv)\/(\d+)$/))) return details(match[1] as Kind, Number(match[2]));
  if ((match = path.match(/^\/(movie|tv)\/(popular|top_rated|upcoming|now_playing|on_the_air)$/))) {
    const shift = match[2]!.length * 3;
    const items = all(match[1] as Kind);
    return list([...items.slice(shift), ...items.slice(0, shift)], page);
  }
  return null;
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (url.pathname.startsWith("/t/p/")) {
    response.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "max-age=3600" });
    return response.end(picture(url.pathname.split("/").pop()!));
  }
  const body = answer(url);
  response.writeHead(body ? 200 : 404, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body ?? { status_message: "Not found" }));
}).listen(PORT, () => console.log(`Mock TMDB on http://localhost:${PORT}`));
