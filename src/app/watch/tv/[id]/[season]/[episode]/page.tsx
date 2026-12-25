import type { Metadata } from "next";
import { loadPlayable } from "@/features/watch/load-playable";
import { WatchPage } from "@/features/watch/watch-page";

type Props = PageProps<"/watch/tv/[id]/[season]/[episode]">;

async function load({ params }: Props) {
  const { id, season, episode } = await params;
  return loadPlayable("tv", id, season, episode);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: `Watch ${(await load(props)).title}`, robots: { index: false } };
}

export default async function WatchEpisodePage(props: Props) {
  return <WatchPage playable={await load(props)} />;
}
