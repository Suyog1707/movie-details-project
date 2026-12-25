"use client";

import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@/features/account/user-provider";
import { request } from "@/lib/fetcher";
import type { SavedList } from "@/shared/saved";
import type { MediaCard, MediaType } from "@/shared/types";

type ListState = {
  /** Undefined while loading or logged out. */
  items: MediaCard[] | undefined;
  error: string;
  has: (type: MediaType, id: number) => boolean;
  toggle: (type: MediaType, id: number) => Promise<void>;
};

const SavedContext = createContext<Record<SavedList, ListState> | null>(null);

const load = (list: SavedList) => request<{ items: MediaCard[] }>(`/api/saved/${list}`).then((data) => data.items);

function useList(list: SavedList, userId: string | undefined): ListState {
  const [data, setData] = useState<{ userId: string; items?: MediaCard[]; error?: string }>();

  useEffect(() => {
    if (!userId) return;
    let current = true;
    load(list)
      .then((items) => current && setData({ userId, items }))
      .catch((error: Error) => current && setData({ userId, error: error.message }));
    return () => {
      current = false;
    };
  }, [list, userId]);

  const own = data && data.userId === userId ? data : undefined;
  const items = own?.items;
  const error = own?.error ?? "";
  const has = useCallback(
    (type: MediaType, id: number) => Boolean(items?.some((item) => item.type === type && item.id === id)),
    [items],
  );
  const toggle = useCallback(
    async (type: MediaType, id: number) => {
      if (!userId) return;
      await request(`/api/saved/${list}/${type}/${id}`, { method: has(type, id) ? "DELETE" : "PUT" });
      setData({ userId, items: await load(list) });
    },
    [has, list, userId],
  );
  return useMemo(() => ({ items, error, has, toggle }), [items, error, has, toggle]);
}

export function SavedProvider({ children }: { children: ReactNode }) {
  const userId = useUser().user?.id;
  const watchlist = useList("watchlist", userId);
  const favorites = useList("favorites", userId);
  const value = useMemo(() => ({ watchlist, favorites }), [watchlist, favorites]);
  return <SavedContext value={value}>{children}</SavedContext>;
}

export function useSaved(list: SavedList) {
  const state = use(SavedContext);
  if (!state) throw new Error("useSaved needs SavedProvider");
  return state[list];
}
