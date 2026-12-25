"use client";

import { useCallback, useEffect, useRef } from "react";
import { request } from "@/lib/fetcher";
import type { PlayableMedia } from "@/shared/episodes";

const SAVE_EVERY_MS = 30_000;

/** Saves the position now and then while playing, and right away on pause or when leaving. */
export function useSaveProgress(media: PlayableMedia) {
  const { type, id, season, episode } = media;
  const latest = useRef<{ position: number; duration: number } | null>(null);
  const savedAt = useRef(0);
  const savedPosition = useRef(-1);

  const save = useCallback(() => {
    const current = latest.current;
    if (!current || current.duration <= 0 || Math.floor(current.position) === savedPosition.current) return;
    savedAt.current = Date.now();
    savedPosition.current = Math.floor(current.position);
    // A lost save is not worth interrupting the film for: the next one replaces it.
    request(`/api/progress/${type}/${id}`, {
      method: "PUT",
      body: { season, episode, ...current },
      keepalive: true,
    }).catch(() => {
      savedPosition.current = -1;
    });
  }, [type, id, season, episode]);

  useEffect(() => {
    latest.current = null;
    savedPosition.current = -1;
    const onHide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      save();
    };
  }, [save]);

  return useCallback(
    (position: number, duration: number, now = false) => {
      latest.current = { position, duration };
      if (now || Date.now() - savedAt.current >= SAVE_EVERY_MS) save();
    },
    [save],
  );
}
