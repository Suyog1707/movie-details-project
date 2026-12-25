"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { PiCheckBold, PiPlayFill, PiPlusBold } from "react-icons/pi";
import { Button, ButtonLink } from "@/components/ui/button";
import { useUser } from "@/features/account/user-provider";
import { useWatchlist } from "@/features/watchlist/watchlist-provider";
import { loginHref } from "@/lib/safe-next";
import type { SeasonLimit } from "@/shared/availability";
import { watchHref } from "@/shared/media";
import type { MediaType } from "@/shared/types";

export function TitleActions({
  type,
  id,
  title,
  limits,
}: {
  type: MediaType;
  id: number;
  title: string;
  limits: SeasonLimit[] | null;
}) {
  const { user } = useUser();
  const { has, toggle } = useWatchlist();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const saved = has(type, id);

  async function toggleList() {
    if (!user) return router.push(loginHref(pathname));
    setPending(true);
    setError("");
    try {
      await toggle(type, id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn't save. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-3">
        {limits && (
          <ButtonLink href={watchHref(type, id, limits[0]?.season)} prefetch={false} aria-label={`Play ${title}`}>
            <PiPlayFill aria-hidden className="text-lg" /> Play
          </ButtonLink>
        )}
        <Button variant="secondary" onClick={toggleList} disabled={pending} aria-pressed={saved}>
          {saved ? <PiCheckBold aria-hidden /> : <PiPlusBold aria-hidden />}
          {saved ? "In your list" : "Add to list"}
        </Button>
      </div>
      {!limits && <p className="mt-3 text-sm text-ink-mute">Our server doesn&apos;t have this title yet.</p>}
      <p role="alert" className="mt-3 text-sm text-brand-soft empty:hidden">
        {error}
      </p>
    </div>
  );
}
