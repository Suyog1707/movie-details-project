import Image from "next/image";
import Link from "next/link";
import { MediaRow } from "@/components/media/media-row";
import { Rating } from "@/components/media/poster-card";
import { titleHref, typeLabel } from "@/shared/media";
import type { MediaCard } from "@/shared/types";

/** The first place gets a wide card, the other nine get posters. */
export function TopTen({ items }: { items: MediaCard[] }) {
  return (
    <MediaRow title="Top 10 this week">
      {items.slice(0, 10).map((item, index) => {
        const wide = index === 0 && item.backdrop;
        const image = wide ? item.backdrop : item.poster;
        return (
          <li key={`${item.type}-${item.id}`} className={`shrink-0 snap-start ${wide ? "w-80 sm:w-128" : "w-40 sm:w-48"}`}>
            <Link href={titleHref(item.type, item.id)} prefetch={false} className="group block rounded-card">
              <div className="relative h-60 overflow-hidden rounded-card bg-raised sm:h-72">
                {image && (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes={wide ? "(min-width: 640px) 512px, 320px" : "192px"}
                    className="object-cover transition duration-300 group-hover:scale-[1.04]"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-canvas/95 to-transparent" />
                <span className="absolute bottom-1 left-3 font-display text-7xl leading-none font-bold tracking-tighter tabular-nums">
                  <span className="sr-only">Number </span>
                  {index + 1}
                </span>
              </div>
              <p className="mt-2.5 truncate text-sm font-medium">{item.title}</p>
              <p className="mt-0.5 flex gap-2 text-xs text-ink-mute">
                <Rating value={item.rating} />
                <span>{typeLabel(item.type)}</span>
              </p>
            </Link>
          </li>
        );
      })}
    </MediaRow>
  );
}
