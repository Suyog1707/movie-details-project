import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { titleHref } from "@/shared/media";
import type { Playable } from "./load-playable";
import { WatchView } from "./watch-view";

export function WatchPage({ playable }: { playable: Playable }) {
  const { available, media, title } = playable;
  if (!available) {
    return (
      <div className="page-x py-12">
        <EmptyState
          title={`We can't play ${title} yet`}
          action={<ButtonLink href={titleHref(media.type, media.id)}>Back to details</ButtonLink>}
        >
          Our server doesn&apos;t have {media.type === "tv" ? "this episode" : "this movie"}. You can add the title to
          your watchlist and check again later.
        </EmptyState>
      </div>
    );
  }
  return <WatchView {...playable} />;
}
