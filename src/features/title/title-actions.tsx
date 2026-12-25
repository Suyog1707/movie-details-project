"use client";

import { useState } from "react";
import { PiPlayFill } from "react-icons/pi";
import { ButtonLink } from "@/components/ui/button";
import { StartParty } from "@/features/party/start-party";
import { SavedButton } from "@/features/saved/saved-button";
import type { SeasonLimit } from "@/shared/availability";
import { watchHref } from "@/shared/media";
import type { MediaType } from "@/shared/types";

export function TitleActions({
  type,
  id,
  title,
  limits,
  firstSeason,
}: {
  type: MediaType;
  id: number;
  title: string;
  limits: SeasonLimit[] | null;
  firstSeason?: number;
}) {
  const [error, setError] = useState("");
  const season = limits?.[0]?.season ?? firstSeason;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-3">
        {/* A show that TMDB lists no seasons for has nothing to play yet. */}
        {(type === "movie" || season !== undefined) && (
          <ButtonLink href={watchHref(type, id, season)} prefetch={false} aria-label={`Play ${title}`}>
            <PiPlayFill aria-hidden className="text-lg" /> Play
          </ButtonLink>
        )}
        {(type === "movie" || season !== undefined) && (
          <StartParty
            media={type === "movie" ? { type, id } : { type, id, season: season ?? 1, episode: 1 }}
            title={title}
          />
        )}
        <SavedButton list="watchlist" type={type} id={id} onError={setError} />
        <SavedButton list="favorites" type={type} id={id} onError={setError} />
      </div>
      <p role="alert" className="mt-3 text-sm text-brand-soft empty:hidden">
        {error}
      </p>
    </div>
  );
}
