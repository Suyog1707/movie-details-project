import { useState } from "react";
import { PiSkipForwardFill } from "react-icons/pi";
import { Button } from "@/components/ui/button";
import { isEpisodeAvailable } from "@/shared/availability";
import { nextEpisode } from "@/shared/episodes";
import type { PartyInfo } from "@/shared/party";

const select = "min-h-11 rounded-lg border border-line bg-surface px-3 text-sm";

export function EpisodePicker({
  info,
  season,
  episode,
  onPick,
}: {
  info: PartyInfo;
  season: number;
  episode: number;
  onPick: (season: number, episode: number) => void;
}) {
  const { seasons, limits } = info;
  const [shownSeason, setShownSeason] = useState(season);
  const next = nextEpisode(seasons, limits, { season, episode });
  const count = seasons.find((item) => item.number === shownSeason)?.episodeCount ?? 0;
  const episodes = Array.from({ length: count }, (_, index) => index + 1).filter((number) =>
    isEpisodeAvailable(limits, shownSeason, number),
  );

  function pick(toSeason: number, toEpisode: number) {
    setShownSeason(toSeason);
    onPick(toSeason, toEpisode);
  }

  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <select aria-label="Season" className={select} value={shownSeason} onChange={(event) => setShownSeason(Number(event.target.value))}>
        {seasons
          .filter((item) => isEpisodeAvailable(limits, item.number, 1))
          .map((item) => (
            <option key={item.number} value={item.number}>
              {item.name}
            </option>
          ))}
      </select>
      <select
        aria-label="Episode"
        className={select}
        value={shownSeason === season ? episode : ""}
        onChange={(event) => pick(shownSeason, Number(event.target.value))}
      >
        {shownSeason !== season && (
          <option value="" disabled>
            Choose an episode
          </option>
        )}
        {episodes.map((number) => (
          <option key={number} value={number}>
            Episode {number}
          </option>
        ))}
      </select>
      {next && (
        <Button variant="secondary" onClick={() => pick(next.season, next.episode)}>
          <PiSkipForwardFill aria-hidden /> Next episode
        </Button>
      )}
    </div>
  );
}
