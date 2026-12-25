"use client";

import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from "react";
import { PLAYER_ORIGIN } from "@/shared/config";
import { type PlayerCommand, type PlayerEvent, parsePlayerMessage } from "./messages";

const SILENCE_MS = 15_000;

export type PlayerHandle = { send: (command: PlayerCommand) => void };

/**
 * The video player in its iframe. Only messages from the player's own address and this
 * exact frame are accepted. Change `src` to load something else.
 */
export function PlayerFrame({
  src,
  title,
  onEvent,
  onReady,
  ref,
}: {
  src: string;
  title: string;
  onEvent: (event: PlayerEvent) => void;
  /** Called when the player says it accepts commands. */
  onReady?: () => void;
  ref?: Ref<PlayerHandle>;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [mounted, setMounted] = useState(false);
  const [heardFrom, setHeardFrom] = useState("");
  const [silentFor, setSilentFor] = useState("");

  const receive = useEffectEvent(({ origin, source, data }: MessageEvent) => {
    if (origin !== PLAYER_ORIGIN || !frame.current || source !== frame.current.contentWindow) return;
    const message = parsePlayerMessage(data);
    if (!message) return;
    if (heardFrom !== src) setHeardFrom(src);
    if (message.kind === "ready") onReady?.();
    if (message.kind === "event") onEvent(message);
  });

  useEffect(() => {
    const listener = (event: MessageEvent) => receive(event);
    window.addEventListener("message", listener);
    // The frame appears only after the listener is in place, so no early message is lost.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    return () => window.removeEventListener("message", listener);
  }, []);

  useEffect(() => {
    if (heardFrom === src) return;
    const timer = setTimeout(() => setSilentFor(src), SILENCE_MS);
    return () => clearTimeout(timer);
  }, [src, heardFrom]);

  useImperativeHandle(ref, () => ({
    send: (command) =>
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ type: "PLAYER_COMMAND", ...command }),
        PLAYER_ORIGIN,
      ),
  }));

  return (
    <div className="relative size-full bg-black">
      {mounted && (
        <iframe
          key={src}
          ref={frame}
          src={src}
          title={title}
          allow="autoplay *; fullscreen *; encrypted-media *"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="size-full border-0"
        />
      )}
      {silentFor === src && heardFrom !== src && (
        <p role="status" className="absolute inset-x-4 top-4 rounded-lg bg-canvas/90 px-4 py-3 text-sm">
          The player hasn&apos;t answered yet. Press play in the video, or reload the page if nothing shows up.
        </p>
      )}
    </div>
  );
}
