"use client";

import { PosterCard, PosterSkeleton, posterGrid } from "@/components/media/poster-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RequireLogin } from "@/features/account/require-login";
import type { SavedList } from "@/shared/saved";
import { useSaved } from "./saved-provider";

const TEXT = {
  watchlist: { heading: "Watchlist", name: "watchlist", button: "Add to list" },
  favorites: { heading: "Favorites", name: "favorites list", button: "Add to favorites" },
};

export function SavedView({ list }: { list: SavedList }) {
  const { items, error } = useSaved(list);
  const { heading, name, button } = TEXT[list];
  return (
    <RequireLogin reason={`Your ${name} is saved to your account.`}>
      {() => (
        <div className="page-x py-8">
          <h1 className="mb-8 text-4xl font-bold tracking-tight sm:text-5xl">{heading}</h1>
          {error && <EmptyState title={`Your ${name} didn't load`}>{error}</EmptyState>}
          {items?.length === 0 && (
            <EmptyState title="Nothing saved yet" action={<ButtonLink href="/browse/movie">Browse movies</ButtonLink>}>
              Open any movie or show and choose “{button}”. It will be waiting for you here.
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
