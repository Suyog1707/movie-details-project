"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PiMagnifyingGlassBold } from "react-icons/pi";
import { PosterSkeleton, posterGrid } from "@/components/media/poster-card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadMoreGrid } from "@/features/browse/load-more-grid";
import { request } from "@/lib/fetcher";
import type { MediaPage } from "@/shared/types";

const sourceFor = (query: string) => `/api/search?q=${encodeURIComponent(query)}`;

export function SearchView() {
  const router = useRouter();
  const [text, setText] = useState(useSearchParams().get("q") ?? "");
  const [query, setQuery] = useState(text.trim());
  const [result, setResult] = useState<{ query: string; page?: MediaPage; error?: string }>();

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = text.trim();
      setQuery(next);
      router.replace(next ? `/search?q=${encodeURIComponent(next)}` : "/search", { scroll: false });
    }, 350);
    return () => clearTimeout(timer);
  }, [text, router]);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    request<MediaPage>(sourceFor(query), { signal: controller.signal })
      .then((page) => setResult({ query, page }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setResult({ query, error: error.message });
      });
    return () => controller.abort();
  }, [query]);

  const loading = Boolean(query) && result?.query !== query;

  return (
    <div className="page-x py-8">
      <h1 className="mb-5 text-4xl font-bold tracking-tight sm:text-5xl">Search</h1>
      <div role="search" className="relative mb-10 max-w-2xl">
        <PiMagnifyingGlassBold aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 text-xl text-ink-mute" />
        <input
          type="search"
          aria-label="Search movies and shows"
          placeholder="Movie or show title"
          autoFocus
          maxLength={100}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-14 w-full rounded-full border border-line bg-surface pr-5 pl-12 text-lg placeholder:text-ink-mute"
        />
      </div>
      <p role="status" className="sr-only">
        {loading ? "Searching" : result?.page ? `${result.page.items.length} results shown` : ""}
      </p>
      {!query && <p className="text-ink-mute">Type a title to search every movie and show on TMDB.</p>}
      {loading && (
        <div className={posterGrid}>
          {Array.from({ length: 12 }, (_, index) => (
            <PosterSkeleton key={index} />
          ))}
        </div>
      )}
      {query && !loading && result?.error && <EmptyState title="Search failed">{result.error}</EmptyState>}
      {query && !loading && result?.page?.items.length === 0 && (
        <EmptyState title={`No results for “${query}”`}>Check the spelling, or try a shorter title.</EmptyState>
      )}
      {query && !loading && result?.page && result.page.items.length > 0 && (
        <LoadMoreGrid key={query} first={result.page} source={sourceFor(query)} />
      )}
    </div>
  );
}
