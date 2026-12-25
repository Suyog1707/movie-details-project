export type PublicUser = {
  id: string;
  userName: string;
  displayName: string;
  bio: string;
  isAdmin: boolean;
};

export type MediaType = "movie" | "tv";

/** What a poster card needs. */
export type MediaCard = {
  id: number;
  type: MediaType;
  title: string;
  year: string;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  rating: number;
  genreIds: number[];
  /** True when the video server has it. */
  available?: boolean;
};

export type Genre = { id: number; name: string };
export type Person = { id: number; name: string; role: string; photo: string | null };
export type Provider = { id: number; name: string; logo: string | null };
export type SeasonSummary = { number: number; name: string; episodeCount: number };
export type Episode = {
  number: number;
  name: string;
  overview: string;
  still: string | null;
  airDate: string | null;
  runtime: number | null;
};

export type TitleDetails = MediaCard & {
  tagline: string;
  logo: string | null;
  runtime: number | null;
  releaseDate: string | null;
  genres: Genre[];
  languages: string[];
  cast: Person[];
  crew: Person[];
  trailerKey: string | null;
  /** The Japanese name of an anime show, used to find it on AniList. Null for everything else. */
  animeName: string | null;
  providers: { stream: Provider[]; rent: Provider[]; buy: Provider[] };
  seasons: SeasonSummary[];
  recommendations: MediaCard[];
};

export type MediaPage = { items: MediaCard[]; page: number; totalPages: number };

export type Review = {
  id: string;
  author: { id: string; name: string };
  content: string;
  createdAt: string;
};

export type WatchPosition = {
  season?: number;
  episode?: number;
  position: number;
  duration: number;
  finished: boolean;
};

export type WatchEntry = WatchPosition & { card: MediaCard };
