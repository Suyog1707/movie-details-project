"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PiUsersThreeFill } from "react-icons/pi";
import { Button } from "@/components/ui/button";
import { useUser } from "@/features/account/user-provider";
import { loginHref } from "@/lib/safe-next";
import type { PlayableMedia } from "@/shared/episodes";
import { RoomForm } from "./room-form";

/** The "Watch party" button. It opens a small form in place. */
export function StartParty({ media, title }: { media: PlayableMedia; title: string }) {
  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const panel = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // On a short screen the form would open below the edge.
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  return (
    <>
      <Button
        variant="secondary"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => (user ? setOpen(!open) : router.push(loginHref(pathname)))}
      >
        <PiUsersThreeFill aria-hidden className="text-lg" /> Watch party
      </Button>
      <div ref={box} id={panel} hidden={!open} className="order-last w-full scroll-mb-24">
        <div className="mt-1 max-w-md animate-enter rounded-panel bg-surface p-5">
          {open && <RoomForm media={media} title={title} />}
        </div>
      </div>
    </>
  );
}
