"use client";

import { MediaRow, PosterItem } from "@/components/media/media-row";
import { PosterCard } from "@/components/media/poster-card";
import type { SavedList } from "@/shared/saved";
import { useSaved } from "./saved-provider";

export function SavedRow({ list, title }: { list: SavedList; title: string }) {
  const { items } = useSaved(list);
  if (!items?.length) return null;
  return (
    <MediaRow title={title} href={`/${list}`}>
      {items.slice(0, 20).map((item) => (
        <PosterItem key={`${item.type}-${item.id}`}>
          <PosterCard item={item} />
        </PosterItem>
      ))}
    </MediaRow>
  );
}
