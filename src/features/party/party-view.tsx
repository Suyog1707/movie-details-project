"use client";

import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { RequireLogin } from "@/features/account/require-login";
import { wasJustCreated } from "./just-created";
import { PartyRoom } from "./party-room";

type Invite = {
  code: string;
  title: string;
  name: string;
  backdrop: string | null;
  hostId: string;
  hostName: string;
  locked: boolean;
};

export function PartyView({ invite }: { invite: Invite }) {
  const [joined, setJoined] = useState(() => wasJustCreated(invite.code));
  const [password, setPassword] = useState("");
  return (
    <RequireLogin reason={`Watch ${invite.title} together with ${invite.hostName}. The link brings you back here after you log in.`}>
      {(user) =>
        joined ? (
          <PartyRoom code={invite.code} userId={user.id} password={password} leaveRoom={() => setJoined(false)} />
        ) : (
          <Lobby
            invite={invite}
            needsPassword={invite.locked && invite.hostId !== user.id}
            join={(typed) => {
              setPassword(typed);
              setJoined(true);
            }}
          />
        )
      }
    </RequireLogin>
  );
}

/** The Join press also allows the browser to start the video with sound. */
function Lobby({ invite, needsPassword, join }: { invite: Invite; needsPassword: boolean; join: (password: string) => void }) {
  const [password, setPassword] = useState("");
  return (
    <section className="relative isolate -mt-17 flex min-h-[80svh] items-end pt-32 pb-16">
      {invite.backdrop && <Image src={invite.backdrop} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />}
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-canvas via-canvas/70 to-canvas/30" />
      <div className="page-x">
        <p className="text-ink-soft">{invite.hostName} invites you to watch</p>
        <h1 className="mt-2 text-5xl leading-[1.05] font-bold tracking-tight sm:text-6xl">{invite.title}</h1>
        {invite.name !== invite.title && <p className="mt-2 text-lg">{invite.name}</p>}
        <p className="mt-4 max-w-[55ch] text-ink-soft">
          The host plays, pauses and jumps for everyone. You can pause your own video, and when you play again you
          land where the host is.
        </p>
        <form
          className="mt-6 grid max-w-xs justify-items-start gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            join(password);
          }}
        >
          {needsPassword && (
            <Field
              label="Room password"
              type="password"
              required
              maxLength={64}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          <Button type="submit" variant="brand" className="min-h-12 px-8 text-base">
            Join
          </Button>
        </form>
      </div>
    </section>
  );
}
