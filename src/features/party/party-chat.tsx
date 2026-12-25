"use client";

import { type FormEvent, useLayoutEffect, useRef, useState } from "react";
import { PiPaperPlaneRightFill, PiSmiley } from "react-icons/pi";
import { IconButton } from "@/components/ui/button";
import { CHAT_MAX_LENGTH, type ChatMessage } from "@/shared/party";

const EMOJI = ["😂", "😍", "😮", "😢", "😡", "👍", "👏", "🔥", "❤️", "🍿"];
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export function PartyChat({
  messages,
  userId,
  send,
}: {
  messages: ChatMessage[];
  userId: string;
  send: (text: string) => Promise<unknown>;
}) {
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const atBottom = useRef(true);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [emoji, setEmoji] = useState(false);

  // Follow new messages, but not while someone is reading older ones.
  useLayoutEffect(() => {
    if (atBottom.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message) return;
    setText("");
    input.current?.focus();
    setError("");
    atBottom.current = true;
    try {
      await send(message);
    } catch (reason) {
      setError((reason as Error).message);
      setText((typed) => typed || message);
    }
  }

  return (
    <section aria-labelledby="party-chat" className="flex min-h-0 flex-1 flex-col rounded-panel bg-surface p-4">
      <h2 id="party-chat" className="font-semibold">
        Chat
      </h2>
      <div
        ref={list}
        role="log"
        aria-label="Messages"
        tabIndex={0}
        onScroll={({ currentTarget: box }) => {
          atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
        }}
        className="mt-3 min-h-0 flex-1 overflow-y-auto rounded-lg"
      >
        <ol className="grid gap-3">
          {messages.length === 0 && <li className="text-sm text-ink-mute">No messages yet.</li>}
          {messages.map((message) => (
            <li key={message.id} className="text-sm">
              <p className="flex items-baseline gap-2">
                <span className="truncate font-semibold">{message.author.id === userId ? "You" : message.author.name}</span>
                <time dateTime={new Date(message.at).toISOString()} className="shrink-0 text-xs text-ink-mute tabular-nums">
                  {time.format(message.at)}
                </time>
              </p>
              <p className="mt-0.5 break-words whitespace-pre-wrap text-ink-soft">{message.text}</p>
            </li>
          ))}
        </ol>
      </div>
      {emoji && (
        <div className="mt-2 flex flex-wrap">
          {EMOJI.map((symbol) => (
            <button
              key={symbol}
              type="button"
              className="size-11 rounded-full text-xl hover:bg-white/10"
              onClick={() => {
                setText((typed) => `${typed}${symbol}`.slice(0, CHAT_MAX_LENGTH));
                input.current?.focus();
              }}
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          ref={input}
          aria-label="Message"
          placeholder="Write a message"
          autoComplete="off"
          maxLength={CHAT_MAX_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-canvas px-4 text-base placeholder:text-ink-mute"
        />
        <IconButton label="Emoji" aria-pressed={emoji} onClick={() => setEmoji(!emoji)}>
          <PiSmiley aria-hidden />
        </IconButton>
        <IconButton label="Send message" type="submit" disabled={!text.trim()}>
          <PiPaperPlaneRightFill aria-hidden />
        </IconButton>
      </form>
      <p role="alert" className="mt-2 text-sm text-brand-soft empty:hidden">
        {error}
      </p>
    </section>
  );
}
