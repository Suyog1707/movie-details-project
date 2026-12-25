import type { Metadata } from "next";
import { TitlePage, titleMetadata } from "@/features/title/title-page";

export const revalidate = 3600;
/** Pages are built on the first visit, then served from the cache. */
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: PageProps<"/tv/[id]">): Promise<Metadata> {
  return titleMetadata("tv", (await params).id);
}

export default async function ShowPage({ params }: PageProps<"/tv/[id]">) {
  return <TitlePage type="tv" id={(await params).id} />;
}
