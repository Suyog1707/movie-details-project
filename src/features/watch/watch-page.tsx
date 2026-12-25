import type { Playable } from "./load-playable";
import { WatchView } from "./watch-view";

export function WatchPage({ playable }: { playable: Playable }) {
  return <WatchView {...playable} />;
}
