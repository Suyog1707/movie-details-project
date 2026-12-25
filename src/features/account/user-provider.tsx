"use client";

import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";
import { request } from "@/lib/fetcher";
import type { PublicUser } from "@/shared/types";

type UserState = {
  user: PublicUser | null;
  /** False until the first check finishes, so pages do not flash the logged-out view. */
  ready: boolean;
  setUser: (user: PublicUser | null) => void;
  refresh: () => Promise<PublicUser | null>;
};

const UserContext = createContext<UserState | null>(null);

/** Loads the user in the browser, so public pages can be cached for everyone. */
export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const next = await request<{ user: PublicUser | null }>("/api/me")
      .then((data) => data.user)
      .catch(() => null);
    setUser(next);
    setReady(true);
    return next;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request
    void refresh();
  }, [refresh]);

  const value = useMemo(() => ({ user, ready, setUser, refresh }), [user, ready, refresh]);
  return <UserContext value={value}>{children}</UserContext>;
}

export function useUser() {
  const state = use(UserContext);
  if (!state) throw new Error("useUser needs UserProvider");
  return state;
}
