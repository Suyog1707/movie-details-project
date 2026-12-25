"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type BrowseKind, SORTS, type Sort } from "@/shared/media";
import type { Genre } from "@/shared/types";

export function BrowseFilters({
  type,
  genres,
  genre,
  sort,
}: {
  type: BrowseKind;
  genres: Genre[];
  genre?: number;
  sort: Sort;
}) {
  const router = useRouter();
  const href = (next: { genre?: number; sort: Sort }) => {
    const query = new URLSearchParams();
    if (next.genre) query.set("genre", String(next.genre));
    if (next.sort !== "popular") query.set("sort", next.sort);
    return `/browse/${type}${query.size ? `?${query}` : ""}`;
  };
  const chip =
    "flex min-h-11 items-center rounded-full bg-white/8 px-4 text-sm font-medium whitespace-nowrap text-ink-soft transition-colors hover:bg-white/15 hover:text-ink aria-[current=true]:bg-ink aria-[current=true]:text-canvas";

  return (
    <div className="mt-6 mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <nav aria-label="Genres" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
        <Link href={href({ sort })} prefetch={false} aria-current={!genre ? "true" : undefined} className={chip}>
          All
        </Link>
        {genres.map((item) => (
          <Link
            key={item.id}
            href={href({ genre: item.id, sort })}
            prefetch={false}
            aria-current={item.id === genre ? "true" : undefined}
            className={chip}
          >
            {item.name}
          </Link>
        ))}
      </nav>
      <label className="flex shrink-0 items-center gap-3 text-sm text-ink-mute">
        Sort by
        <select
          value={sort}
          onChange={(event) => router.push(href({ genre, sort: event.target.value as Sort }))}
          className="min-h-11 rounded-lg border border-line bg-surface px-3 text-ink"
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
