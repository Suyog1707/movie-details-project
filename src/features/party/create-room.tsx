"use client";

import { useState } from "react";
import { PiPlusBold } from "react-icons/pi";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { MediaCard } from "@/shared/types";
import { RoomForm } from "./room-form";
import { TitleSearch } from "./title-search";

export function CreateRoom() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<MediaCard>();
  const close = () => {
    setOpen(false);
    setPicked(undefined);
  };
  return (
    <>
      <Button variant="brand" onClick={() => setOpen(true)}>
        <PiPlusBold aria-hidden /> Create room
      </Button>
      <Dialog open={open} title="Create room" onClose={close}>
        {picked ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 truncate font-medium">{picked.title}</p>
              <Button variant="secondary" onClick={() => setPicked(undefined)}>
                Change
              </Button>
            </div>
            {/* A show starts at its first episode, and the host can pick another in the room. */}
            <RoomForm media={{ type: picked.type, id: picked.id }} title={picked.title} />
          </>
        ) : (
          <TitleSearch onPick={setPicked} />
        )}
      </Dialog>
    </>
  );
}
