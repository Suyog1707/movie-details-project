import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="page-x grid min-h-[60vh] content-center justify-items-start gap-4">
      <h1 className="text-5xl font-bold tracking-tight">We couldn&apos;t find that page</h1>
      <p className="max-w-prose text-ink-soft">The link may be old, or the title may have been removed from TMDB.</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <ButtonLink href="/">Go home</ButtonLink>
        <ButtonLink href="/search" variant="secondary">
          Search for a title
        </ButtonLink>
      </div>
    </div>
  );
}
