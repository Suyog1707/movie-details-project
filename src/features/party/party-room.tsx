"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PiCheckBold, PiCopyBold, PiPauseFill } from "react-icons/pi";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/field";
import { PlayerFrame, type PlayerHandle } from "@/features/player/player-frame";
import { useSaveProgress } from "@/features/watch/use-save-progress";
import type { PlayerEvent } from "@/features/player/messages";
import { SITE_URL } from "@/shared/config";
import { episodeLabel } from "@/shared/episodes";
import type { CloseReason, PartyInfo } from "@/shared/party";
import { emptyRoom, PartyConnection, type RoomState } from "./connection";
import { EpisodePicker } from "./episode-picker";
import { PartyChat } from "./party-chat";
import { PartyMembers } from "./party-members";
import type { SyncStatus } from "./sync";

export function PartyRoom({ code, userId }: { code: string; userId: string }) {
  const player = useRef<PlayerHandle>(null);
  const [visit, setVisit] = useState(0);
  const [connection, setConnection] = useState<PartyConnection | null>(null);
  const [room, setRoom] = useState<RoomState>(emptyRoom);

  useEffect(() => {
    const next = new PartyConnection(code, userId, setRoom, (command) => player.current?.send(command));
    setConnection(next);
    return () => next.close();
  }, [code, userId, visit]);

  if (room.phase === "closed" || room.phase === "failed") {
    const rejoin = () => {
      setRoom(emptyRoom);
      setVisit(visit + 1);
    };
    return <Closed reason={room.closeReason} error={room.error} rejoin={rejoin} />;
  }
  if (room.phase === "joining" || !room.info || !connection) {
    return (
      <div className="page-x grid min-h-[60vh] place-content-center" role="status">
        <p className="animate-pulse text-ink-soft">Joining the party</p>
      </div>
    );
  }
  return <OpenRoom key={visit} room={room} info={room.info} userId={userId} connection={connection} player={player} />;
}

function OpenRoom({
  room,
  info,
  userId,
  connection,
  player,
}: {
  room: RoomState;
  info: PartyInfo;
  userId: string;
  connection: PartyConnection;
  player: React.RefObject<PlayerHandle | null>;
}) {
  const { view, season, episode, hostId, members, messages, online } = room;
  const save = useSaveProgress({ type: info.type, id: info.mediaId, season, episode });
  const [error, setError] = useState("");
  const isHost = hostId === userId;
  const host = members.find((member) => member.id === hostId)?.name ?? "the host";
  const label = episodeLabel(season, episode);

  function onEvent(event: PlayerEvent) {
    connection.onPlayerEvent(event);
    if (event.currentTime > 0) save(event.currentTime, event.duration, event.event === "pause" || event.event === "ended");
  }

  const act = (action: Promise<unknown>) => {
    setError("");
    action.catch((reason: Error) => setError(reason.message));
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pb-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 lg:pr-[clamp(1rem,4vw,3.5rem)]">
      <div className="min-w-0">
        <div className="relative aspect-video w-full overflow-hidden bg-black lg:rounded-r-panel">
          {view.frame ? (
            <PlayerFrame
              key={view.frame.id}
              ref={player}
              src={view.frame.src}
              title={`${info.title} ${label}`.trim()}
              onEvent={onEvent}
              onReady={connection.onPlayerReady}
            />
          ) : (
            <div className="grid size-full place-content-center justify-items-center gap-3 p-6 text-center">
              <PiPauseFill aria-hidden className="text-5xl text-ink-mute" />
              <p className="text-lg font-semibold">Host paused</p>
              <p className="text-sm text-ink-soft">The video comes back when {host} plays it.</p>
            </div>
          )}
        </div>
        <div className="page-x mt-4 lg:pr-0">
          <Status status={view.status} online={online} host={host} />
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight">{info.title}</h1>
              {label && <p className="mt-1 text-ink-soft">{label}</p>}
              <p className="mt-1 text-sm text-ink-mute">{info.isPublic ? "Public party" : "Private party"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyInvite code={info.code} />
              <ButtonLink href="/party" variant="quiet">
                Leave
              </ButtonLink>
              {isHost && (
                <ConfirmButton variant="danger" question="End for everyone?" onConfirm={() => act(connection.end())}>
                  End party
                </ConfirmButton>
              )}
            </div>
          </div>
          {isHost && season && episode && (
            <EpisodePicker info={info} season={season} episode={episode} onPick={connection.changeEpisode} />
          )}
          <div className="mt-4">
            <FormMessage>{error}</FormMessage>
          </div>
        </div>
      </div>
      <aside className="page-x grid min-w-0 content-start gap-6 lg:px-0 lg:pt-4">
        <PartyMembers
          members={members}
          hostId={hostId}
          userId={userId}
          onRemove={(id) => act(connection.remove(id))}
          onHandover={(id) => act(connection.handover(id))}
        />
        <PartyChat messages={messages} userId={userId} send={connection.chat} />
      </aside>
    </div>
  );
}

function Status({ status, online, host }: { status: SyncStatus; online: boolean; host: string }) {
  const texts: Record<SyncStatus, string> = {
    host: "You're the host. Everyone follows your video.",
    "in-sync": `Playing together with ${host}`,
    "self-paused": "You paused. Play to rejoin the host.",
    "host-paused": "Host paused",
    "press-play": "Your browser is waiting. Press play in the video to start.",
  };
  const live = online && (status === "host" || status === "in-sync");
  return (
    <p role="status" className="flex items-center gap-2.5 text-sm font-medium">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${live ? "bg-success" : "bg-rating"}`} />
      {online ? texts[status] : "Connection lost. Reconnecting."}
    </p>
  );
}

function CopyInvite({ code }: { code: string }) {
  const [result, setResult] = useState<"copied" | "failed">();
  const link = `${SITE_URL}/party/${code}`;

  useEffect(() => {
    if (result !== "copied") return;
    const timer = setTimeout(() => setResult(undefined), 2500);
    return () => clearTimeout(timer);
  }, [result]);

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => navigator.clipboard.writeText(link).then(() => setResult("copied"), () => setResult("failed"))}
      >
        {result === "copied" ? <PiCheckBold aria-hidden /> : <PiCopyBold aria-hidden />}
        <span aria-live="polite">{result === "copied" ? "Link copied" : "Copy invite link"}</span>
      </Button>
      {result === "failed" && (
        <input
          readOnly
          aria-label="Invite link"
          value={link}
          onFocus={(event) => event.target.select()}
          className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
        />
      )}
    </>
  );
}

function Closed({ reason, error, rejoin }: { reason?: CloseReason; error?: string; rejoin: () => void }) {
  const texts: Record<CloseReason, { title: string; text: string }> = {
    ended: { title: "The party has ended", text: "The host ended it, or was away for too long." },
    removed: { title: "The host removed you", text: "You can't join this party again." },
    "other-tab": { title: "You opened this party somewhere else", text: "It can only be open in one place at a time." },
  };
  const { title, text } = reason ? texts[reason] : { title: "We couldn't open this party", text: error ?? "" };
  const canReturn = !reason || reason === "other-tab";
  return (
    <div className="page-x py-12">
      <EmptyState
        title={title}
        action={
          <div className="flex flex-wrap items-center gap-4">
            {canReturn && <Button onClick={rejoin}>{reason ? "Watch here instead" : "Try again"}</Button>}
            <Link href="/party" className="text-ink underline underline-offset-4">
              See public parties
            </Link>
          </div>
        }
      >
        {text}
      </EmptyState>
    </div>
  );
}
