"use client";

import { useState } from "react";
import { PiPlayFill } from "react-icons/pi";
import { Button } from "@/components/ui/button";

/** Loads YouTube only after a click, so the page stays fast and nothing is tracked before that. */
export function Trailer({ videoKey, title }: { videoKey: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="page-x">
      <h2 className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">Trailer</h2>
      <div className="grid aspect-video max-w-4xl place-items-center overflow-hidden rounded-panel bg-surface">
        {open ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1`}
            title={`${title} trailer`}
            allow="autoplay; fullscreen; encrypted-media"
            allowFullScreen
            className="size-full"
          />
        ) : (
          <Button variant="secondary" onClick={() => setOpen(true)}>
            <PiPlayFill aria-hidden className="text-lg" /> Play trailer
          </Button>
        )}
      </div>
    </section>
  );
}
