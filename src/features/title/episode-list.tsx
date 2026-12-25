"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PiPlayFill } from "react-icons/pi";
import { Button } from "@/components/ui/button";
import { request } from "@/lib/fetcher";
import { isEpisodeAvailable, type SeasonLimit } from "@/shared/availability";
import { formatRuntime, watchHref } from "@/shared/media";
import type { Episode, SeasonSummary } from "@/shared/types";

export function EpisodeList({
  showId,
  seasons,
  limits,
  startSeason,
}: {
  showId: number;
  seasons: SeasonSummary[];
  /** Null when the video server does not have this show. */
  limits: SeasonLimit[] | null;
  startSeason?: number;
}) {
  const [season, setSeason] = useState(startSeason ?? limits?.[0]?.season ?? seasons[0]!.number);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ season: number; episodes?: Episode[]; error?: string }>();

  useEffect(() => {
    const controller = new AbortController();
    request<{ episodes: Episode[] }>(`/api/tv/${showId}/season/${season}`, { signal: controller.signal })
      .then(({ episodes }) => setResult({ season, episodes }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setResult({ season, error: error.message });
      });
    return () => controller.abort();
  }, [showId, season, attempt]);

  const current = result?.season === season ? result : undefined;

  return (
    <section className="page-x">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Episodes</h2>
        <select
          aria-label="Season"
          value={season}
          onChange={(event) => setSeason(Number(event.target.value))}
          className="min-h-11 rounded-lg border border-line bg-surface px-3 text-sm"
        >
          {seasons.map((item) => (
            <option key={item.number} value={item.number}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      {!current && (
        <div aria-busy="true" className="grid gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-card bg-surface" />
          ))}
        </div>
      )}
      {current?.error && (
        <div className="grid justify-items-start gap-3">
          <p className="text-ink-soft">{current.error}</p>
          <Button variant="secondary" onClick={() => { setResult(undefined); setAttempt((n) => n + 1); }}>
            Try again
          </Button>
        </div>
      )}
      {current?.episodes && (
        <ol className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
          {current.episodes.map((episode) => {
            const available = limits !== null && isEpisodeAvailable(limits, season, episode.number);
            return (
            <li key={episode.number} className={`relative flex gap-4 rounded-card p-2 ${available ? "transition-colors hover:bg-white/6" : ""}`}>
              <div className="relative aspect-video w-32 shrink-0 self-start overflow-hidden rounded-lg bg-raised sm:w-44">
                {episode.still && <Image src={episode.still} alt="" fill sizes="176px" className="object-cover" />}
                {available && (
                  <span className="absolute inset-0 grid place-items-center bg-canvas/30 text-2xl">
                    <PiPlayFill aria-hidden />
                  </span>
                )}
              </div>
              <div className="min-w-0 py-1">
                <h3 className="font-sans text-sm font-semibold">
                  <span className="tabular-nums">{episode.number}.</span>{" "}
                  {available ? (
                    <Link href={watchHref("tv", showId, season, episode.number)} prefetch={false} className="after:absolute after:inset-0 after:rounded-card">
                      {episode.name}
                    </Link>
                  ) : (
                    episode.name
                  )}
                </h3>
                {episode.runtime && <p className="mt-0.5 text-xs text-ink-mute">{formatRuntime(episode.runtime)}</p>}
                <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{episode.overview}</p>
              </div>
            </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
