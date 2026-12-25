"use client";

import { MediaRow, PosterItem } from "@/components/media/media-row";
import { PosterCard } from "@/components/media/poster-card";
import { useWatchlist } from "./watchlist-provider";

export function WatchlistRow() {
  const { items } = useWatchlist();
  if (!items?.length) return null;
  return (
    <MediaRow title="Your watchlist" href="/watchlist">
      {items.slice(0, 20).map((item) => (
        <PosterItem key={`${item.type}-${item.id}`}>
          <PosterCard item={item} />
        </PosterItem>
      ))}
    </MediaRow>
  );
}
