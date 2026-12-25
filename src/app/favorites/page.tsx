import type { Metadata } from "next";
import { SavedView } from "@/features/saved/saved-view";

export const metadata: Metadata = { title: "Favorites" };

export default function FavoritesPage() {
  return <SavedView list="favorites" />;
}
