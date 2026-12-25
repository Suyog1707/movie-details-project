import { MediaRow, PosterItem } from "@/components/media/media-row";
import { PosterCard } from "@/components/media/poster-card";
import { ButtonLink } from "@/components/ui/button";
import { Hero } from "@/features/home/hero";
import { TopTen } from "@/features/home/top-ten";
import { ContinueRow } from "@/features/history/continue-row";
import { SavedRow } from "@/features/saved/saved-row";
import { getLibraryPage } from "@/server/services/library";
import { getGenres, getList } from "@/server/tmdb";
import { watchHref } from "@/shared/media";
import type { MediaCard } from "@/shared/types";

export const revalidate = 3600;

/** One failed row should not take the whole page down. */
const orEmpty = (list: Promise<MediaCard[]>) =>
  list.catch((error) => {
    console.error("Home row failed:", error);
    return [];
  });

export default async function HomePage() {
  const [trending, movieGenres, showGenres, library, ...lists] = await Promise.all([
    getList("/trending/all/week"),
    getGenres("movie"),
    getGenres("tv"),
    getLibraryPage(1),
    orEmpty(getList("/movie/popular", "movie")),
    orEmpty(getList("/tv/on_the_air", "tv")),
    orEmpty(getList("/movie/top_rated", "movie")),
    orEmpty(getList("/tv/top_rated", "tv")),
    orEmpty(getList("/movie/upcoming", "movie")),
  ]);
  const [popularMovies = [], airingShows = [], topMovies = [], topShows = [], upcoming = []] = lists;

  const genreNames = new Map([...movieGenres, ...showGenres].map((genre) => [genre.id, genre.name]));
  const slides = trending
    .filter((item) => item.backdrop && item.overview)
    .slice(0, 5)
    .map((item) => ({
      ...item,
      genres: item.genreIds.slice(0, 2).flatMap((id) => genreNames.get(id) ?? []),
      playHref: item.available ? watchHref(item.type, item.id) : null,
    }));

  const rows = [
    { title: "Ready to play", href: "/library", items: library.items },
    { title: "Popular movies", href: "/browse/movie", items: popularMovies },
    { title: "Shows airing now", href: "/browse/tv", items: airingShows },
    { title: "Top rated movies", href: "/browse/movie?sort=rating", items: topMovies },
    { title: "Top rated shows", href: "/browse/tv?sort=rating", items: topShows },
    { title: "Coming to cinemas", items: upcoming },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 pt-2">
      <Hero slides={slides} />
      <ContinueRow />
      <SavedRow list="watchlist" title="Your watchlist" />
      <SavedRow list="favorites" title="Your favorites" />
      <TopTen items={trending} />
      {rows.map(
        ({ title, href, items }) =>
          items.length > 0 && (
            <MediaRow key={title} title={title} href={href}>
              {items.map((item) => (
                <PosterItem key={`${item.type}-${item.id}`}>
                  <PosterCard item={item} />
                </PosterItem>
              ))}
            </MediaRow>
          ),
      )}
      <section className="page-x">
        <h2 className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">Browse by genre</h2>
        <div className="flex flex-wrap gap-2">
          {movieGenres.map((genre) => (
            <ButtonLink key={genre.id} href={`/browse/movie?genre=${genre.id}`} prefetch={false} variant="secondary">
              {genre.name}
            </ButtonLink>
          ))}
        </div>
      </section>
    </div>
  );
}
