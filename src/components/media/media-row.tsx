"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { PiCaretLeftBold, PiCaretRightBold } from "react-icons/pi";
import { IconButton } from "@/components/ui/button";

/** A titled row that scrolls sideways. Children must be <li> elements. */
export function MediaRow({
  title,
  note,
  href,
  still = false,
  children,
}: {
  title: string;
  note?: string;
  href?: string;
  /** The items hold no links, so the row itself must take keyboard focus to be scrolled. */
  still?: boolean;
  children: ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const headingId = useId();
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const element = list.current;
    if (!element) return;
    const start = element.scrollLeft < 8;
    const end = element.scrollLeft + element.clientWidth > element.scrollWidth - 8;
    setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
  }, []);

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  const scroll = (direction: 1 | -1) => {
    const element = list.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.85 });
  };

  return (
    <section aria-labelledby={headingId}>
      <div className="page-x mb-3 flex min-h-11 items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 id={headingId} className="text-xl font-semibold tracking-tight sm:text-2xl">
            {href ? (
              <Link href={href} className="hover:underline hover:underline-offset-4">
                {title}
              </Link>
            ) : (
              title
            )}
          </h2>
          {note && <p className="mt-0.5 text-sm text-ink-mute">{note}</p>}
        </div>
        {!(edges.start && edges.end) && (
          <div className="hidden shrink-0 sm:flex">
            <IconButton label={`Scroll ${title} back`} disabled={edges.start} onClick={() => scroll(-1)}>
              <PiCaretLeftBold />
            </IconButton>
            <IconButton label={`Scroll ${title} forward`} disabled={edges.end} onClick={() => scroll(1)}>
              <PiCaretRightBold />
            </IconButton>
          </div>
        )}
      </div>
      <ul
        ref={list}
        onScroll={measure}
        tabIndex={still ? 0 : undefined}
        aria-labelledby={still ? headingId : undefined}
        className="page-x scrollbar-none relative flex snap-x scroll-smooth gap-3 overflow-x-auto scroll-px-[clamp(1rem,4vw,3.5rem)] py-1 sm:gap-4"
      >
        {children}
      </ul>
    </section>
  );
}

export function PosterItem({ children }: { children: ReactNode }) {
  return <li className="w-36 shrink-0 snap-start sm:w-44 lg:w-48">{children}</li>;
}
