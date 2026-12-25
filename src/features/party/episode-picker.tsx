import { useState } from "react";
import { PiPlayFill, PiSkipForwardFill } from "react-icons/pi";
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
  const [chosen, setChosen] = useState({ season, episode });
  const [current, setCurrent] = useState({ season, episode });
  if (current.season !== season || current.episode !== episode) {
    setCurrent({ season, episode });
    setChosen({ season, episode });
  }
  const changed = chosen.season !== season || chosen.episode !== episode;
  const next = nextEpisode(seasons, limits, { season, episode });
  const count = seasons.find((item) => item.number === chosen.season)?.episodeCount ?? 0;
  const episodes = Array.from({ length: count }, (_, index) => index + 1).filter((number) =>
    isEpisodeAvailable(limits, chosen.season, number),
  );

  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <select aria-label="Season" className={select} value={chosen.season} onChange={(event) => setChosen({ season: Number(event.target.value), episode: 1 })}>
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
        value={chosen.episode}
        onChange={(event) => setChosen({ ...chosen, episode: Number(event.target.value) })}
      >
        {episodes.map((number) => (
          <option key={number} value={number}>
            Episode {number}
          </option>
        ))}
      </select>
      {changed && (
        <Button onClick={() => onPick(chosen.season, chosen.episode)}>
          <PiPlayFill aria-hidden /> Play episode
        </Button>
      )}
      {next && (
        <Button variant="secondary" onClick={() => onPick(next.season, next.episode)}>
          <PiSkipForwardFill aria-hidden /> Next episode
        </Button>
      )}
    </div>
  );
}
