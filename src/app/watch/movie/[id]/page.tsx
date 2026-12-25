import type { Metadata } from "next";
import { loadPlayable } from "@/features/watch/load-playable";
import { WatchPage } from "@/features/watch/watch-page";

type Props = PageProps<"/watch/movie/[id]">;

const load = async ({ params }: Props) => loadPlayable("movie", (await params).id);

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: `Watch ${(await load(props)).title}`, robots: { index: false } };
}

export default async function WatchMoviePage(props: Props) {
  return <WatchPage playable={await load(props)} />;
}
