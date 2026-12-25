"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PiArrowLeftBold, PiSkipForwardFill } from "react-icons/pi";
import { Button, ButtonLink } from "@/components/ui/button";
import { RequireLogin } from "@/features/account/require-login";
import { type PlayerEvent, playerUrl } from "@/features/player/messages";
import { StartParty } from "@/features/party/start-party";
import { PlayerFrame } from "@/features/player/player-frame";
import { EpisodeList } from "@/features/title/episode-list";
import { request } from "@/lib/fetcher";
import { episodeLabel, nextEpisode } from "@/shared/episodes";
import { titleHref, watchHref } from "@/shared/media";
import type { WatchPosition } from "@/shared/types";
import type { Playable } from "./load-playable";
import { useSaveProgress } from "./use-save-progress";

const NEXT_DELAY_SECONDS = 10;

export function WatchView(playable: Playable) {
  return (
    <RequireLogin reason="Log in to watch, so we can remember where you stopped.">
      {() => <Watch {...playable} />}
    </RequireLogin>
  );
}

function Watch({ media, title, seasons, inLibrary, anime }: Playable) {
  const { type, id, season, episode } = media;
  const router = useRouter();
  const save = useSaveProgress(media);
  const [startAt, setStartAt] = useState<number>();
  const [ended, setEnded] = useState(false);
  const label = episodeLabel(season, episode);
  const next = useMemo(
    // No limits: every episode can be played.
    () => (season && episode ? nextEpisode(seasons, [], { season, episode }) : null),
    [seasons, season, episode],
  );
  const nextHref = next && watchHref("tv", id, next.season, next.episode);

  useEffect(() => {
    let current = true;
    request<{ progress: WatchPosition | null }>(`/api/progress/${type}/${id}`)
      .then(({ progress }) => {
        const same = progress && !progress.finished && progress.season === season && progress.episode === episode;
        return same ? progress.position : 0;
      })
      .catch(() => 0)
      .then((position) => current && setStartAt(position));
    return () => {
      current = false;
    };
  }, [type, id, season, episode]);

  const src = useMemo(
    () =>
      startAt === undefined
        ? null
        : playerUrl({ type, id, season, episode }, { progress: startAt, autoplay: true, anime }),
    [startAt, type, id, season, episode, anime],
  );

  function onEvent({ event, currentTime, duration }: PlayerEvent) {
    save(currentTime, duration, event === "pause" || event === "ended");
    if (event === "ended") setEnded(true);
    if (event === "play") setEnded(false);
  }

  return (
    <div className="pb-8">
      <div className="mx-auto aspect-video max-h-[calc(100dvh-10rem)] w-full max-w-[calc((100dvh-10rem)*16/9)] bg-black">
        {src && <PlayerFrame src={src} title={`${title} ${label}`.trim()} onEvent={onEvent} />}
      </div>
      <div className="page-x mt-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {label && <p className="mt-1 text-ink-soft">{label}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={titleHref(type, id)} variant="quiet">
            <PiArrowLeftBold aria-hidden /> Details
          </ButtonLink>
          {inLibrary && <StartParty media={media} title={title} />}
          {nextHref && (
            <ButtonLink href={nextHref} prefetch={false} variant="secondary">
              <PiSkipForwardFill aria-hidden /> Next episode
            </ButtonLink>
          )}
        </div>
      </div>
      {ended && nextHref && <UpNext label={episodeLabel(next.season, next.episode)} go={() => router.push(nextHref)} />}
      {ended && !nextHref && (
        <p className="page-x mt-6 text-ink-soft">
          That&apos;s the end. <Link href="/library" className="text-ink underline underline-offset-4">See what else is ready to play</Link>.
        </p>
      )}
      {type === "tv" && (
        <div className="mt-12">
          <EpisodeList showId={id} seasons={seasons} startSeason={season} />
        </div>
      )}
    </div>
  );
}

function UpNext({ label, go }: { label: string; go: () => void }) {
  const [left, setLeft] = useState(NEXT_DELAY_SECONDS);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    if (cancelled) return;
    if (left === 0) return go();
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, cancelled, go]);

  if (cancelled) return null;
  return (
    <div className="page-x mt-6">
      <div className="flex flex-wrap items-center gap-4 rounded-panel bg-surface p-5">
        <p className="mr-auto">
          Up next: {label}, in <span className="tabular-nums">{left}</span>
        </p>
        <Button onClick={go}>Play now</Button>
        <Button variant="quiet" onClick={() => setCancelled(true)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
