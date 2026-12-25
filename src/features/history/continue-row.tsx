"use client";

import { MediaRow } from "@/components/media/media-row";
import { ProgressCard } from "./progress-card";
import { useHistory } from "./use-history";

export function ContinueRow() {
  const { entries } = useHistory();
  const open = entries?.filter((entry) => !entry.finished && entry.card.available);
  if (!open?.length) return null;
  return (
    <MediaRow title="Continue watching" href="/history">
      {open.slice(0, 20).map((entry) => (
        <li key={`${entry.card.type}-${entry.card.id}`} className="w-64 shrink-0 snap-start sm:w-80">
          <ProgressCard entry={entry} />
        </li>
      ))}
    </MediaRow>
  );
}
