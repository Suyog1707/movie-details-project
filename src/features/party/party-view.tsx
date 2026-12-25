"use client";

import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RequireLogin } from "@/features/account/require-login";
import { wasJustCreated } from "./just-created";
import { PartyRoom } from "./party-room";

type Invite = { code: string; title: string; backdrop: string | null; hostName: string };

export function PartyView({ invite }: { invite: Invite }) {
  const [joined, setJoined] = useState(() => wasJustCreated(invite.code));
  return (
    <RequireLogin reason={`Watch ${invite.title} together with ${invite.hostName}. The link brings you back here after you log in.`}>
      {(user) => (joined ? <PartyRoom code={invite.code} userId={user.id} /> : <Lobby invite={invite} join={() => setJoined(true)} />)}
    </RequireLogin>
  );
}

/** The Join press also allows the browser to start the video with sound. */
function Lobby({ invite, join }: { invite: Invite; join: () => void }) {
  return (
    <section className="relative isolate -mt-17 flex min-h-[80svh] items-end pt-32 pb-16">
      {invite.backdrop && <Image src={invite.backdrop} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />}
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-canvas via-canvas/70 to-canvas/30" />
      <div className="page-x">
        <p className="text-ink-soft">{invite.hostName} invites you to watch</p>
        <h1 className="mt-2 text-5xl leading-[1.05] font-bold tracking-tight sm:text-6xl">{invite.title}</h1>
        <p className="mt-4 max-w-[55ch] text-ink-soft">
          The host plays, pauses and jumps for everyone. You can pause your own video, and when you play again you
          land where the host is.
        </p>
        <Button variant="brand" className="mt-6 min-h-12 px-8 text-base" onClick={join}>
          Join
        </Button>
      </div>
    </section>
  );
}
