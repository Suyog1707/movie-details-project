import Image from "next/image";
import Link from "next/link";
import { PiPlayFill } from "react-icons/pi";
import { episodeLabel } from "@/shared/episodes";
import { titleHref, watchHref } from "@/shared/media";
import type { WatchEntry } from "@/shared/types";

export function ProgressCard({ entry }: { entry: WatchEntry }) {
  const { card, season, episode, position, duration, finished } = entry;
  const minutesLeft = Math.max(1, Math.round((duration - position) / 60));
  const image = card.backdrop ?? card.poster;
  return (
    <Link
      href={card.available ? watchHref(card.type, card.id, season, episode) : titleHref(card.type, card.id)}
      prefetch={false}
      className="group block rounded-card"
    >
      <div className="relative aspect-video overflow-hidden rounded-card bg-raised">
        {image && (
          <Image src={image} alt="" fill sizes="320px" className="object-cover transition duration-300 group-hover:scale-[1.04]" />
        )}
        {card.available && (
          <span className="absolute inset-0 grid place-items-center bg-canvas/25 text-4xl transition-colors group-hover:bg-canvas/10">
            <PiPlayFill aria-hidden />
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-ink/25">
          <div className="h-full bg-brand" style={{ width: `${finished ? 100 : (position / Math.max(duration, 1)) * 100}%` }} />
        </div>
      </div>
      <p className="mt-2.5 truncate text-sm font-medium">{card.title}</p>
      <p className="mt-0.5 truncate text-xs text-ink-mute">
        {[episodeLabel(season, episode), finished ? "Finished" : `${minutesLeft} min left`].filter(Boolean).join(" · ")}
      </p>
    </Link>
  );
}
