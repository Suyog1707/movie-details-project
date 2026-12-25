"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { PiPauseFill, PiPlayFill } from "react-icons/pi";
import { Rating } from "@/components/media/poster-card";
import { ButtonLink } from "@/components/ui/button";
import { titleHref, typeLabel } from "@/shared/media";
import type { MediaCard } from "@/shared/types";

const SLIDE_MS = 8000;

export type HeroSlide = MediaCard & { genres: string[]; playHref: string | null };

export function Hero({ slides }: { slides: HeroSlide[] }) {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const running = playing && !held && slides.length > 1;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the setting is only known in the browser
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setCurrent((index) => (index + 1) % slides.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [running, current, slides.length]);

  const slide = slides[current];
  if (!slide) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured titles"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="page-x"
    >
      <div className="relative isolate flex min-h-[min(38rem,78svh)] items-end overflow-hidden rounded-panel bg-surface">
        {slides.map(
          (item, index) =>
            item.backdrop && (
              <Image
                key={`${item.type}-${item.id}`}
                src={item.backdrop}
                alt=""
                fill
                sizes="100vw"
                priority={index === 0}
                loading={index === 0 ? undefined : "lazy"}
                className={`-z-20 object-cover object-[center_20%] transition-opacity duration-700 ${index === current ? "opacity-100" : "opacity-0"}`}
              />
            ),
        )}
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-canvas via-canvas/55 to-transparent sm:bg-linear-to-tr sm:via-canvas/40" />

        <div key={slide.id} className="w-full max-w-2xl animate-enter p-5 pb-8 sm:p-10">
          <h1 className="text-4xl leading-[1.05] font-bold tracking-tight sm:text-6xl">{slide.title}</h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-ink-soft">
            <Rating value={slide.rating} />
            <span>{typeLabel(slide.type)}</span>
            {slide.year && <span className="tabular-nums">{slide.year}</span>}
            {slide.genres.length > 0 && <span>{slide.genres.join(", ")}</span>}
          </p>
          <p className="mt-3 line-clamp-3 max-w-prose text-pretty text-ink-soft">{slide.overview}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {slide.playHref && (
              <ButtonLink href={slide.playHref}>
                <PiPlayFill aria-hidden className="text-lg" /> Play
              </ButtonLink>
            )}
            <ButtonLink href={titleHref(slide.type, slide.id)} variant={slide.playHref ? "secondary" : "primary"}>
              More info
            </ButtonLink>
          </div>
        </div>

        {slides.length > 1 && (
          <div className="absolute top-3 right-3 flex items-center rounded-full bg-canvas/60 backdrop-blur-md sm:pl-3 sm:top-5 sm:right-5">
            {slides.map((item, index) => (
              <button
                key={`${item.type}-${item.id}`}
                type="button"
                aria-label={`Show ${item.title}`}
                aria-current={index === current ? "true" : undefined}
                onClick={() => setCurrent(index)}
                className="hidden h-11 w-7 place-items-center sm:grid"
              >
                <span className={`h-1 rounded-full transition-colors ${index === current ? "w-6 bg-ink" : "w-3 bg-ink/40"}`} />
              </button>
            ))}
            <button
              type="button"
              aria-label={playing ? "Pause slides" : "Play slides"}
              onClick={() => setPlaying((value) => !value)}
              className="grid size-11 place-items-center"
            >
              {playing ? <PiPauseFill /> : <PiPlayFill />}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
