"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page-x grid min-h-[60vh] content-center justify-items-start gap-4">
      <h1 className="text-4xl font-bold tracking-tight">This page didn&apos;t load</h1>
      <p className="max-w-prose text-ink-soft">We couldn&apos;t get the movie data. This usually passes in a moment.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
