import Image from "next/image";
import Link from "next/link";
import { PiPlayFill, PiStarFill } from "react-icons/pi";
import { titleHref, typeLabel } from "@/shared/media";
import type { MediaCard } from "@/shared/types";

export function Rating({ value }: { value: number }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <PiStarFill aria-hidden className="text-rating" />
      <span className="sr-only">Rated</span>
      {value.toFixed(1)}
    </span>
  );
}

export function PosterCard({ item, priority }: { item: MediaCard; priority?: boolean }) {
  return (
    // Prefetch is off: a page shows dozens of cards, and each prefetch would call TMDB.
    <Link href={titleHref(item.type, item.id)} prefetch={false} className="group block rounded-card">
      <div className="relative aspect-2/3 overflow-hidden rounded-card bg-raised">
        {item.poster && (
          <Image
            src={item.poster}
            alt=""
            fill
            sizes="(min-width: 1024px) 200px, (min-width: 640px) 180px, 45vw"
            priority={priority}
            className="object-cover transition duration-300 group-hover:scale-[1.04] group-hover:brightness-110"
          />
        )}
        {item.available && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-canvas/85 px-2 py-1 text-xs font-semibold backdrop-blur-sm">
            <PiPlayFill aria-hidden className="text-brand-soft" /> Ready to play
          </span>
        )}
      </div>
      <p className="mt-2.5 truncate text-sm font-medium">{item.title}</p>
      <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-mute">
        <Rating value={item.rating} />
        {item.year && <span className="tabular-nums">{item.year}</span>}
        <span>{typeLabel(item.type)}</span>
      </p>
    </Link>
  );
}

export function PosterSkeleton() {
  return (
    <div aria-hidden>
      <div className="aspect-2/3 animate-pulse rounded-card bg-raised" />
      <div className="mt-3 h-3.5 w-3/4 animate-pulse rounded bg-raised" />
      <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-raised" />
    </div>
  );
}

export const posterGrid =
  "grid grid-cols-2 gap-x-3 gap-y-7 min-[480px]:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7";
