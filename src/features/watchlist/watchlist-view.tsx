"use client";

import { PosterCard, PosterSkeleton, posterGrid } from "@/components/media/poster-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RequireLogin } from "@/features/account/require-login";
import { useWatchlist } from "./watchlist-provider";

export function WatchlistView() {
  const { items, error } = useWatchlist();
  return (
    <RequireLogin reason="Your watchlist is saved to your account.">
      {() => (
        <div className="page-x py-8">
          <h1 className="mb-8 text-4xl font-bold tracking-tight sm:text-5xl">Watchlist</h1>
          {error && <EmptyState title="Your watchlist didn't load">{error}</EmptyState>}
          {items?.length === 0 && (
            <EmptyState title="Nothing saved yet" action={<ButtonLink href="/browse/movie">Browse movies</ButtonLink>}>
              Open any movie or show and choose “Add to list”. It will be waiting for you here.
            </EmptyState>
          )}
          {!error && items?.length !== 0 && (
            <ul className={posterGrid}>
              {items
                ? items.map((item) => (
                    <li key={`${item.type}-${item.id}`}>
                      <PosterCard item={item} />
                    </li>
                  ))
                : Array.from({ length: 6 }, (_, index) => (
                    <li key={index}>
                      <PosterSkeleton />
                    </li>
                  ))}
            </ul>
          )}
        </div>
      )}
    </RequireLogin>
  );
}
