"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  PiArrowLeftBold, PiChatCircle, PiCornersIn, PiCornersOut, PiLink, PiPauseFill, PiUsers, PiVideo,
} from "react-icons/pi";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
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
import { TitleSearch } from "./title-search";
import { useFullscreen } from "./use-fullscreen";

export function PartyRoom({
  code,
  userId,
  password,
  leaveRoom,
}: {
  code: string;
  userId: string;
  password: string;
  /** Back to the screen before joining, for example to type the password again. */
  leaveRoom: () => void;
}) {
  const player = useRef<PlayerHandle>(null);
  const [visit, setVisit] = useState(0);
  const [connection, setConnection] = useState<PartyConnection | null>(null);
  const [room, setRoom] = useState<RoomState>(emptyRoom);

  useEffect(() => {
    const next = new PartyConnection(code, userId, password, setRoom, (command) => player.current?.send(command));
    setConnection(next);
    return () => next.close();
  }, [code, userId, password, visit]);

  if (room.phase === "closed" || room.phase === "failed") {
    const rejoin = () => {
      if (room.phase === "failed") return leaveRoom();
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

type Panel = "people" | "video" | "leave" | null;

/** The room covers the whole window, with the video in the middle and the chat beside it. */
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
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(box);
  const [panel, setPanel] = useState<Panel>(null);
  const [chatOpen, setChatOpen] = useState(true);
  const [seen, setSeen] = useState(messages.length);
  const [error, setError] = useState("");
  const isHost = hostId === userId;
  const host = members.find((member) => member.id === hostId)?.name ?? "the host";
  const hostAway = online && !members.some((member) => member.id === hostId);
  const label = episodeLabel(season, episode);
  const close = () => setPanel(null);
  if (chatOpen && seen !== messages.length) setSeen(messages.length);
  const unread = messages.length > seen;

  function onEvent(event: PlayerEvent) {
    connection.onPlayerEvent(event);
    if (event.currentTime > 0) save(event.currentTime, event.duration, event.event === "pause" || event.event === "ended");
  }

  const act = (action: Promise<unknown>) => {
    setError("");
    action.catch((reason: Error) => setError(reason.message));
  };

  function leave() {
    // Even when the server can't be reached, leaving must work: it notices the lost connection.
    connection.leave().catch(() => {}).finally(() => router.push("/party"));
  }

  return (
    <div ref={box} className="fixed inset-0 z-50 flex flex-col bg-black">
      <header className="flex flex-wrap items-center gap-x-2 px-2 py-2 sm:px-4">
        <IconButton label="Leave room" onClick={() => setPanel("leave")}>
          <PiArrowLeftBold aria-hidden />
        </IconButton>
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="truncate text-base font-semibold">{info.name}</h1>
          <p className="truncate text-sm text-ink-mute">
            {[info.name !== info.title && info.title, label, info.locked ? "Private" : "Public"].filter(Boolean).join(" · ")}
          </p>
        </div>
        <nav aria-label="Room" className="ml-auto flex items-center">
          <Invite code={info.code} locked={info.locked} />
          {isHost && (
            <IconButton label="Change video" onClick={() => setPanel("video")}>
              <PiVideo aria-hidden />
            </IconButton>
          )}
          <IconButton
            label={unread ? "Chat, new messages" : "Chat"}
            aria-pressed={chatOpen}
            onClick={() => setChatOpen(!chatOpen)}
            className={`relative ${chatOpen ? "bg-white/12" : ""}`}
          >
            <PiChatCircle aria-hidden />
            {unread && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-brand" />}
          </IconButton>
          <IconButton label={`People, ${members.length} watching`} className="w-auto! grid-flow-col gap-1.5 px-3" onClick={() => setPanel("people")}>
            <PiUsers aria-hidden />
            <span aria-hidden className="text-sm font-semibold tabular-nums">{members.length}</span>
          </IconButton>
          {fullscreen.supported && (
            <IconButton label={fullscreen.full ? "Exit full screen" : "Full screen"} onClick={fullscreen.toggle}>
              {fullscreen.full ? <PiCornersIn aria-hidden /> : <PiCornersOut aria-hidden />}
            </IconButton>
          )}
        </nav>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-w-0 flex-col max-lg:flex-none lg:flex-1">
          <div className="relative min-h-0 w-full bg-black max-lg:aspect-video lg:flex-1">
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
                <p className="text-lg font-semibold">{hostAway ? "The host is away" : "Host paused"}</p>
                <p className="text-sm text-ink-soft">The video comes back when {host} plays it.</p>
              </div>
            )}
          </div>
          <div className="grid gap-2 px-4 py-3">
            <Status status={view.status} online={online} host={host} hostAway={hostAway} />
            {isHost && season && episode && (
              <EpisodePicker info={info} season={season} episode={episode} onPick={connection.changeEpisode} />
            )}
            <FormMessage>{error}</FormMessage>
          </div>
        </div>
        {chatOpen && (
          <aside className="flex min-h-0 flex-1 flex-col p-2 lg:w-88 lg:flex-none">
            <PartyChat messages={messages} userId={userId} send={connection.chat} />
          </aside>
        )}
      </div>

      <Dialog open={panel === "people"} title="Participants" onClose={close}>
        <PartyMembers
          members={members}
          hostId={hostId}
          userId={userId}
          onRemove={(id) => act(connection.remove(id))}
          onHandover={(id) => act(connection.handover(id))}
        />
        {isHost && (
          <ConfirmButton variant="danger" question="End for everyone?" onConfirm={() => act(connection.end())}>
            End party
          </ConfirmButton>
        )}
      </Dialog>
      <Dialog open={panel === "video"} title="Change video" onClose={close}>
        <TitleSearch
          onPick={({ type, id }) => {
            close();
            act(connection.changeVideo({ type, id }));
          }}
        />
      </Dialog>
      <Dialog open={panel === "leave"} title="Leave room" onClose={close}>
        <p className="text-ink-soft">
          Are you sure you want to leave this room?
          {isHost &&
            (members.length > 1
              ? " Another participant becomes the host."
              : " You're the only one here, so the room will be deleted.")}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={close}>
            Cancel
          </Button>
          <Button onClick={leave}>Leave</Button>
        </div>
      </Dialog>
    </div>
  );
}

function Status({
  status,
  online,
  host,
  hostAway,
}: {
  status: SyncStatus;
  online: boolean;
  host: string;
  hostAway: boolean;
}) {
  const texts: Record<SyncStatus, string> = {
    host: "You're the host. Everyone follows your video.",
    "in-sync": `Playing together with ${host}`,
    "self-paused": "You paused. Play to rejoin the host.",
    "host-paused": "Host paused",
    "press-play": "Your browser is waiting. Press play in the video to start.",
  };
  const away = "The host is away. The party ends if they don't come back within 10 minutes.";
  const live = online && !hostAway && (status === "host" || status === "in-sync");
  return (
    <p role="status" className="flex items-center gap-2.5 text-sm font-medium">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${live ? "bg-success" : "bg-rating"}`} />
      {!online ? "Connection lost. Reconnecting." : hostAway ? away : texts[status]}
    </p>
  );
}

/** Copies the link. In a private room it also reminds you to share the password. */
function Invite({ code, locked }: { code: string; locked: boolean }) {
  const [result, setResult] = useState<"copied" | "failed">();
  const link = `${SITE_URL}/party/${code}`;

  useEffect(() => {
    if (result !== "copied") return;
    const timer = setTimeout(() => setResult(undefined), 4000);
    return () => clearTimeout(timer);
  }, [result]);

  return (
    <>
      <IconButton
        label="Copy invite link"
        onClick={() => navigator.clipboard.writeText(link).then(() => setResult("copied"), () => setResult("failed"))}
      >
        <PiLink aria-hidden />
      </IconButton>
      <p role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-10 mx-auto w-fit rounded-full bg-raised px-5 py-3 text-sm empty:hidden">
        {result === "copied" && `Link copied${locked ? ". Share the password with friends you invite" : ""}`}
      </p>
      <Dialog open={result === "failed"} title="Invite link" onClose={() => setResult(undefined)}>
        <input
          readOnly
          aria-label="Invite link"
          value={link}
          onFocus={(event) => event.target.select()}
          className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
        />
      </Dialog>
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
  const box = useRef<HTMLDivElement>(null);
  // The room this replaces held the focus, so screen readers would miss the news.
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} className="page-x py-12 outline-none">
      <EmptyState
        title={title}
        action={
          <div className="flex flex-wrap items-center gap-4">
            {canReturn && <Button onClick={rejoin}>{reason ? "Watch here instead" : "Try again"}</Button>}
            <Link href="/party" className="text-ink underline underline-offset-4">
              See other rooms
            </Link>
          </div>
        }
      >
        {text}
      </EmptyState>
    </div>
  );
}
