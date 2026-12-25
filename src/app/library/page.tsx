import type { Metadata } from "next";
import { LoadMoreGrid } from "@/features/browse/load-more-grid";
import { getLibraryPage } from "@/server/services/library";

export const metadata: Metadata = { title: "Ready to play" };
export const revalidate = 600;

export default async function LibraryPage() {
  const first = await getLibraryPage(1);
  return (
    <div className="page-x py-8">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Ready to play</h1>
      <p className="mt-3 mb-8 text-ink-soft">Every movie and show you can watch here right now.</p>
      <LoadMoreGrid first={first} source="/api/library?" />
    </div>
  );
}
