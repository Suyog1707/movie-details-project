"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { PiCheckBold, PiHeartBold, PiHeartFill, PiPlusBold } from "react-icons/pi";
import { Button } from "@/components/ui/button";
import { useUser } from "@/features/account/user-provider";
import { loginHref } from "@/lib/safe-next";
import type { SavedList } from "@/shared/saved";
import type { MediaType } from "@/shared/types";
import { useSaved } from "./saved-provider";

const LOOKS = {
  watchlist: { add: "Add to list", added: "In your list", AddIcon: PiPlusBold, AddedIcon: PiCheckBold },
  favorites: { add: "Add to favorites", added: "In your favorites", AddIcon: PiHeartBold, AddedIcon: PiHeartFill },
};

export function SavedButton({
  list,
  type,
  id,
  onError,
}: {
  list: SavedList;
  type: MediaType;
  id: number;
  onError: (message: string) => void;
}) {
  const { user } = useUser();
  const { has, toggle } = useSaved(list);
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const saved = has(type, id);
  const { add, added, AddIcon, AddedIcon } = LOOKS[list];

  async function press() {
    if (!user) return router.push(loginHref(pathname));
    setPending(true);
    onError("");
    try {
      await toggle(type, id);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "That didn't save. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button variant="secondary" onClick={press} disabled={pending} aria-pressed={saved}>
      {saved ? <AddedIcon aria-hidden /> : <AddIcon aria-hidden />}
      {saved ? added : add}
    </Button>
  );
}
