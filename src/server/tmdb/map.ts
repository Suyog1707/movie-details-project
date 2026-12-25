import { PROVIDER_REGION } from "@/shared/media";
import type { Episode, MediaCard, MediaType, Person, Provider, TitleDetails } from "@/shared/types";

export type RawMedia = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_name?: string;
  original_language?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  genre_ids?: number[];
};

export type RawList = { results: RawMedia[]; page: number; total_pages: number };

type RawPerson = { id: number; name: string; character?: string; job?: string; profile_path?: string | null };
type RawProvider = { provider_id: number; provider_name: string; logo_path?: string | null };

export type RawDetails = RawMedia & {
  tagline?: string;
  runtime?: number | null;
  episode_run_time?: number[];
  genres?: { id: number; name: string }[];
  spoken_languages?: { english_name: string }[];
  created_by?: RawPerson[];
  seasons?: { season_number: number; name: string; episode_count: number }[];
  credits?: { cast?: RawPerson[]; crew?: RawPerson[] };
  videos?: { results?: { key: string; site: string; type: string; official: boolean }[] };
  images?: { logos?: { file_path: string; iso_639_1: string | null }[] };
  recommendations?: RawList;
  "watch/providers"?: {
    results?: Record<string, { flatrate?: RawProvider[]; rent?: RawProvider[]; buy?: RawProvider[] }>;
  };
};

export type RawSeason = {
  episodes?: {
    episode_number: number;
    name: string;
    overview?: string;
    still_path?: string | null;
    air_date?: string | null;
    runtime?: number | null;
  }[];
};

export function toCard(raw: RawMedia, type: MediaType): MediaCard {
  return {
    id: raw.id,
    type,
    title: raw.title ?? raw.name ?? "Untitled",
    year: (raw.release_date ?? raw.first_air_date ?? "").slice(0, 4),
    overview: raw.overview ?? "",
    poster: raw.poster_path ?? null,
    backdrop: raw.backdrop_path ?? null,
    rating: Math.round((raw.vote_average ?? 0) * 10) / 10,
    genreIds: raw.genre_ids ?? [],
  };
}

/** Turns a TMDB list into cards, dropping people, repeats and entries without a poster. */
export function toCards(list: RawMedia[], fallback?: MediaType): MediaCard[] {
  const cards = new Map<string, MediaCard>();
  for (const raw of list) {
    const type = raw.media_type ?? fallback;
    if ((type !== "movie" && type !== "tv") || !raw.poster_path) continue;
    const key = `${type}:${raw.id}`;
    if (!cards.has(key)) cards.set(key, toCard(raw, type));
  }
  return [...cards.values()];
}

const toPerson = (raw: RawPerson, role: string): Person => ({
  id: raw.id,
  name: raw.name,
  role,
  photo: raw.profile_path ?? null,
});

const toProviders = (list: RawProvider[] = []): Provider[] =>
  list.map((raw) => ({ id: raw.provider_id, name: raw.provider_name, logo: raw.logo_path ?? null }));

/** TMDB has no anime type: a Japanese animated show counts as one. */
export const ANIMATION_GENRE = 16;

const KEY_JOBS = ["Director", "Screenplay", "Writer", "Producer", "Original Music Composer"];

function keyCrew(raw: RawDetails): Person[] {
  const people = new Map<number, Person>();
  for (const person of raw.created_by ?? []) people.set(person.id, toPerson(person, "Creator"));
  for (const job of KEY_JOBS) {
    for (const person of raw.credits?.crew ?? []) {
      if (person.job !== job) continue;
      const known = people.get(person.id);
      if (known) known.role += `, ${job}`;
      else people.set(person.id, toPerson(person, job));
    }
  }
  return [...people.values()].slice(0, 12);
}

export function toDetails(raw: RawDetails, type: MediaType): TitleDetails {
  const trailers = (raw.videos?.results ?? []).filter(
    (video) => video.site === "YouTube" && video.type === "Trailer",
  );
  const providers = raw["watch/providers"]?.results?.[PROVIDER_REGION];
  const logos = raw.images?.logos ?? [];
  const isAnime =
    type === "tv" && raw.original_language === "ja" && (raw.genres ?? []).some((genre) => genre.id === ANIMATION_GENRE);
  return {
    ...toCard(raw, type),
    tagline: raw.tagline ?? "",
    logo: (logos.find((logo) => logo.iso_639_1 === "en") ?? logos[0])?.file_path ?? null,
    runtime: raw.runtime ?? raw.episode_run_time?.[0] ?? null,
    releaseDate: raw.release_date || raw.first_air_date || null,
    genres: raw.genres ?? [],
    genreIds: (raw.genres ?? []).map((genre) => genre.id),
    languages: (raw.spoken_languages ?? []).map((language) => language.english_name),
    cast: (raw.credits?.cast ?? []).slice(0, 20).map((person) => toPerson(person, person.character ?? "")),
    crew: keyCrew(raw),
    trailerKey: (trailers.find((video) => video.official) ?? trailers[0])?.key ?? null,
    providers: {
      stream: toProviders(providers?.flatrate),
      rent: toProviders(providers?.rent),
      buy: toProviders(providers?.buy),
    },
    animeName: isAnime ? (raw.original_name ?? raw.name ?? null) : null,
    seasons: (raw.seasons ?? [])
      .filter((season) => season.season_number > 0 && season.episode_count > 0)
      .map((season) => ({
        number: season.season_number,
        name: season.name,
        episodeCount: season.episode_count,
      })),
    recommendations: toCards(raw.recommendations?.results ?? [], type),
  };
}

export const toEpisodes = (raw: RawSeason): Episode[] =>
  (raw.episodes ?? []).map((episode) => ({
    number: episode.episode_number,
    name: episode.name,
    overview: episode.overview ?? "",
    still: episode.still_path ?? null,
    airDate: episode.air_date ?? null,
    runtime: episode.runtime ?? null,
  }));
