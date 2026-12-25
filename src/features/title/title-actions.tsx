"use client";

import { useState } from "react";
import { PiPlayFill } from "react-icons/pi";
import { ButtonLink } from "@/components/ui/button";
import { StartParty } from "@/features/party/start-party";
import { SavedButton } from "@/features/saved/saved-button";
import type { SeasonLimit } from "@/shared/availability";
import { watchHref } from "@/shared/media";
import type { MediaType } from "@/shared/types";
import { TrailerButton } from "./trailer";

export function TitleActions({
  type,
  id,
  title,
  limits,
  trailerKey,
  firstSeason = 1,
}: {
  type: MediaType;
  id: number;
  title: string;
  limits: SeasonLimit[] | null;
  trailerKey: string | null;
  firstSeason?: number;
}) {
  const [error, setError] = useState("");

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-3">
        {limits && (
          <ButtonLink href={watchHref(type, id, limits[0]?.season ?? firstSeason)} prefetch={false} aria-label={`Play ${title}`}>
            <PiPlayFill aria-hidden className="text-lg" /> Play
          </ButtonLink>
        )}
        {trailerKey && <TrailerButton videoKey={trailerKey} title={title} main={!limits} />}
        {limits && (
          <StartParty
            media={type === "movie" ? { type, id } : { type, id, season: limits[0]?.season ?? firstSeason, episode: 1 }}
            title={title}
          />
        )}
        <SavedButton list="watchlist" type={type} id={id} onError={setError} />
        <SavedButton list="favorites" type={type} id={id} onError={setError} />
      </div>
      {!limits && <p className="mt-3 text-sm text-ink-mute">Our server doesn&apos;t have this title yet.</p>}
      <p role="alert" className="mt-3 text-sm text-brand-soft empty:hidden">
        {error}
      </p>
    </div>
  );
}
