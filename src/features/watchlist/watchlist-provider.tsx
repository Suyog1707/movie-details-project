"use client";

import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@/features/account/user-provider";
import { request } from "@/lib/fetcher";
import type { MediaCard, MediaType } from "@/shared/types";

type WatchlistState = {
  /** Undefined while loading or logged out. */
  items: MediaCard[] | undefined;
  error: string;
  has: (type: MediaType, id: number) => boolean;
  toggle: (type: MediaType, id: number) => Promise<void>;
};

const WatchlistContext = createContext<WatchlistState | null>(null);

const load = () => request<{ items: MediaCard[] }>("/api/watchlist").then((data) => data.items);

export function WatchlistProvider({ children }: { children: ReactNode }) {
  const userId = useUser().user?.id;
  const [data, setData] = useState<{ userId: string; items?: MediaCard[]; error?: string }>();

  useEffect(() => {
    if (!userId) return;
    let current = true;
    load()
      .then((items) => current && setData({ userId, items }))
      .catch((error: Error) => current && setData({ userId, error: error.message }));
    return () => {
      current = false;
    };
  }, [userId]);

  const own = data && data.userId === userId ? data : undefined;
  const items = own?.items;
  const has = useCallback(
    (type: MediaType, id: number) => Boolean(items?.some((item) => item.type === type && item.id === id)),
    [items],
  );

  const toggle = useCallback(
    async (type: MediaType, id: number) => {
      if (!userId) return;
      await request(`/api/watchlist/${type}/${id}`, { method: has(type, id) ? "DELETE" : "PUT" });
      setData({ userId, items: await load() });
    },
    [has, userId],
  );

  const value = useMemo(() => ({ items, error: own?.error ?? "", has, toggle }), [items, own?.error, has, toggle]);
  return <WatchlistContext value={value}>{children}</WatchlistContext>;
}

export function useWatchlist() {
  const state = use(WatchlistContext);
  if (!state) throw new Error("useWatchlist needs WatchlistProvider");
  return state;
}
