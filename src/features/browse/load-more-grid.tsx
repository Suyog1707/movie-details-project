"use client";

import { useState } from "react";
import { PosterCard, posterGrid } from "@/components/media/poster-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { request } from "@/lib/fetcher";
import type { MediaCard, MediaPage } from "@/shared/types";

const keyOf = (item: MediaCard) => `${item.type}:${item.id}`;

/** TMDB lists shift between requests, so the same title can appear on two pages. */
function merge(old: MediaCard[], added: MediaCard[]) {
  const known = new Set(old.map(keyOf));
  return [...old, ...added.filter((item) => !known.has(keyOf(item)))];
}

/** Shows the first page from the server, then loads more on request. */
export function LoadMoreGrid({ first, source }: { first: MediaPage; source: string }) {
  const [items, setItems] = useState(first.items);
  const [page, setPage] = useState(first.page);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  if (items.length === 0) {
    return <EmptyState title="Nothing here yet">Try another genre or a different sort order.</EmptyState>;
  }

  async function loadMore() {
    setPending(true);
    setError("");
    try {
      const next = await request<MediaPage>(`${source}&page=${page + 1}`);
      setItems((old) => merge(old, next.items));
      setPage(next.page);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Loading failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <ul className={posterGrid}>
        {items.map((item, index) => (
          <li key={keyOf(item)}>
            <PosterCard item={item} priority={index < 6} />
          </li>
        ))}
      </ul>
      <div className="mt-10 grid justify-items-center gap-3" aria-live="polite">
        {error && <p className="text-sm text-brand-soft">{error}</p>}
        {page < first.totalPages && (
          <Button variant="secondary" onClick={loadMore} disabled={pending}>
            {pending ? "Loading…" : error ? "Try again" : "Show more"}
          </Button>
        )}
      </div>
    </>
  );
}
