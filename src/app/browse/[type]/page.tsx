import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseFilters } from "@/features/browse/browse-filters";
import { LoadMoreGrid } from "@/features/browse/load-more-grid";
import { browse, getGenres } from "@/server/tmdb";
import { isBrowseKind, isSort, parseId } from "@/shared/media";

const heading = { movie: "Movies", tv: "Shows", anime: "Anime" } as const;

export async function generateMetadata({ params }: PageProps<"/browse/[type]">): Promise<Metadata> {
  const { type } = await params;
  return isBrowseKind(type) ? { title: heading[type] } : {};
}

export default async function BrowsePage({ params, searchParams }: PageProps<"/browse/[type]">) {
  const { type } = await params;
  if (!isBrowseKind(type)) notFound();
  const query = await searchParams;
  const sort = isSort(query.sort) ? query.sort : "popular";
  const requested = typeof query.genre === "string" ? parseId(query.genre) : null;
  const genres = await getGenres(type);
  const genre = genres.find((item) => item.id === requested);
  const first = await browse(type, { genre: genre?.id, sort, page: 1 });

  return (
    <div className="page-x py-8">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
        {genre ? `${genre.name} ${heading[type].toLowerCase()}` : heading[type]}
      </h1>
      <BrowseFilters type={type} genres={genres} genre={genre?.id} sort={sort} />
      <LoadMoreGrid
        key={`${type}-${genre?.id}-${sort}`}
        first={first}
        source={`/api/browse?type=${type}&sort=${sort}${genre ? `&genre=${genre.id}` : ""}`}
      />
    </div>
  );
}
