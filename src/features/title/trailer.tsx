"use client";

import { useRef, useState } from "react";
import { PiFilmSlateFill, PiXBold } from "react-icons/pi";
import { Button, IconButton } from "@/components/ui/button";

/** Loads YouTube only after a click, so the page stays fast and nothing is tracked before that. */
export function TrailerButton({ videoKey, title, main }: { videoKey: string; title: string; main: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  function show() {
    setOpen(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <Button variant={main ? "primary" : "secondary"} onClick={show}>
        <PiFilmSlateFill aria-hidden className="text-lg" /> Play trailer
      </Button>
      <dialog
        ref={dialog}
        aria-label={`${title} trailer`}
        onClose={() => setOpen(false)}
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        className="m-auto w-[min(64rem,calc(100vw-2rem),calc((100dvh-7rem)*16/9))] max-w-none bg-transparent text-ink backdrop:bg-canvas/85"
      >
        <div className="flex justify-end pb-2">
          <IconButton label="Close trailer" onClick={() => dialog.current?.close()}>
            <PiXBold aria-hidden />
          </IconButton>
        </div>
        <div className="aspect-video overflow-hidden rounded-panel bg-surface">
          {open && (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1`}
              title={`${title} trailer`}
              allow="autoplay; fullscreen; encrypted-media"
              allowFullScreen
              className="size-full"
            />
          )}
        </div>
      </dialog>
    </>
  );
}
