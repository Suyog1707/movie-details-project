import type { Metadata } from "next";
import { SavedView } from "@/features/saved/saved-view";

export const metadata: Metadata = { title: "Watchlist" };

export default function WatchlistPage() {
  return <SavedView list="watchlist" />;
}
