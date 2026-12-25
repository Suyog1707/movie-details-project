"use client";

import { useCallback, useEffect, useState } from "react";
import { useUser } from "@/features/account/user-provider";
import { request } from "@/lib/fetcher";
import type { MediaCard, WatchEntry } from "@/shared/types";

export function useHistory() {
  const userId = useUser().user?.id;
  const [data, setData] = useState<{ userId: string; entries?: WatchEntry[]; error?: string }>();

  useEffect(() => {
    if (!userId) return;
    let current = true;
    request<{ entries: WatchEntry[] }>("/api/progress")
      .then(({ entries }) => current && setData({ userId, entries }))
      .catch((error: Error) => current && setData({ userId, error: error.message }));
    return () => {
      current = false;
    };
  }, [userId]);

  const remove = useCallback(async ({ type, id }: MediaCard) => {
    await request(`/api/progress/${type}/${id}`, { method: "DELETE" });
    setData((old) =>
      old?.entries
        ? { ...old, entries: old.entries.filter(({ card }) => card.type !== type || card.id !== id) }
        : old,
    );
  }, []);

  const own = data?.userId === userId ? data : undefined;
  return { entries: own?.entries, error: own?.error ?? "", remove };
}
