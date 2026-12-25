"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Field, FormMessage } from "@/components/ui/field";
import { request } from "@/lib/fetcher";
import { typeLabel } from "@/shared/media";
import type { MediaCard, MediaPage } from "@/shared/types";

const WAIT_MS = 300;

/** Finds a movie or show to watch together. */
export function TitleSearch({ onPick }: { onPick: (title: MediaCard) => void }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; items?: MediaCard[]; error?: string }>();
  const wanted = query.trim();

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request<MediaPage>(`/api/search?q=${encodeURIComponent(wanted)}`, { signal: controller.signal }).then(
        ({ items }) => setResult({ query: wanted, items }),
        (error: Error) => {
          if (!controller.signal.aborted) setResult({ query: wanted, error: error.message });
        },
      );
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [wanted]);

  const current = result?.query === wanted ? result : undefined;

  return (
    <div className="grid gap-4">
      <Field
        label="Search for a movie or show"
        type="search"
        autoComplete="off"
        maxLength={100}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <FormMessage>{current?.error}</FormMessage>
      {!wanted && <p className="text-sm text-ink-mute">Type a title to find something to watch.</p>}
      {wanted && !current && <p className="animate-pulse text-sm text-ink-mute">Searching</p>}
      {current?.items?.length === 0 && <p className="text-sm text-ink-mute">Nothing found.</p>}
      <ul className="grid max-h-[50dvh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4">
        {current?.items?.map((item) => (
          <li key={`${item.type}-${item.id}`}>
            <button type="button" onClick={() => onPick(item)} className="group block w-full rounded-card text-left">
              <span className="relative block aspect-2/3 overflow-hidden rounded-card bg-raised">
                {item.poster && <Image src={item.poster} alt="" fill sizes="140px" className="object-cover" />}
              </span>
              <span className="mt-1.5 block truncate text-sm font-medium">{item.title}</span>
              <span className="block text-xs text-ink-mute">{[typeLabel(item.type), item.year].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
