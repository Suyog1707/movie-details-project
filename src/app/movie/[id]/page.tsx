import type { Metadata } from "next";
import { TitlePage, titleMetadata } from "@/features/title/title-page";

export const revalidate = 3600;
/** Pages are built on the first visit, then served from the cache. */
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: PageProps<"/movie/[id]">): Promise<Metadata> {
  return titleMetadata("movie", (await params).id);
}

export default async function MoviePage({ params }: PageProps<"/movie/[id]">) {
  return <TitlePage type="movie" id={(await params).id} />;
}
