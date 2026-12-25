import { z } from "zod";
import type { SeasonLimit } from "./availability";
import type { EpisodeRef } from "./episodes";
import type { MediaType, SeasonSummary } from "./types";

/** Where the party is. `at` is the server time when `position` was true. */
export type PlaybackState = {
  paused: boolean;
  position: number;
  at: number;
  /** Goes up with every change, so late messages can be dropped. */
  seq: number;
  season?: number;
  episode?: number;
};

export type PartyInfo = {
  code: string;
  /** The room name the host chose. */
  name: string;
  /** True when joining needs the password. */
  locked: boolean;
  type: MediaType;
  mediaId: number;
  title: string;
  backdrop: string | null;
  seasons: SeasonSummary[];
  limits: SeasonLimit[];
};

export type PartyMember = { id: string; name: string };
export type ChatMessage = { id: string; author: PartyMember; text: string; at: number };

export type PartySnapshot = {
  info: PartyInfo;
  hostId: string;
  state: PlaybackState;
  members: PartyMember[];
  messages: ChatMessage[];
};

export type PartyListItem = {
  code: string;
  name: string;
  locked: boolean;
  title: string;
  backdrop: string | null;
  type: MediaType;
  season?: number;
  episode?: number;
  hostName: string;
  memberCount: number;
};

export type CloseReason = "ended" | "removed" | "other-tab";
export type Ack<T = object> = (answer: ({ ok: true } & T) | { ok: false; message: string }) => void;

export type HostControl = { paused: boolean; position: number } & Partial<EpisodeRef>;

export type ClientEvents = {
  "party:join": (input: { code: string; password?: string }, ack: Ack<{ snapshot: PartySnapshot }>) => void;
  "party:control": (input: HostControl, ack: Ack) => void;
  "party:chat": (input: { text: string }, ack: Ack) => void;
  "party:remove": (input: { userId: string }, ack: Ack) => void;
  "party:handover": (input: { userId: string }, ack: Ack) => void;
  "party:end": (ack: Ack) => void;
  "party:leave": (ack: Ack) => void;
  /** Sent by the host after the website saved a new title for the party. */
  "party:video": (ack: Ack) => void;
  clock: (ack: (serverTime: number) => void) => void;
};

export type ServerEvents = {
  "party:state": (state: PlaybackState) => void;
  "party:members": (members: PartyMember[]) => void;
  "party:host": (hostId: string) => void;
  "party:message": (message: ChatMessage) => void;
  "party:closed": (reason: CloseReason) => void;
  "party:video": (change: { info: PartyInfo; state: PlaybackState }) => void;
};

export const CHAT_MAX_LENGTH = 500;

const userId = z.uuid();
export const partyCode = z.string().regex(/^[a-z2-9]{10}$/);
const password = z.string().min(4, "Use at least 4 characters.").max(64);
export const joinInput = z.object({ code: partyCode, password: z.string().max(64).optional() });
export const controlInput = z.object({
  paused: z.boolean(),
  position: z.number().min(0).max(1_000_000),
  season: z.number().int().positive().max(999).optional(),
  episode: z.number().int().positive().max(9999).optional(),
});
export const chatInput = z.object({ text: z.string().trim().min(1).max(CHAT_MAX_LENGTH) });
export const memberInput = z.object({ userId });

const video = {
  type: z.enum(["movie", "tv"]),
  id: z.number().int().positive(),
  /** For a show. Left out, it starts at the first episode. */
  season: z.number().int().positive().optional(),
  episode: z.number().int().positive().optional(),
};
export const partyVideoSchema = z.object(video);
export const createPartySchema = z.object({
  ...video,
  name: z.string().trim().max(60).optional(),
  /** A party with a password is private. */
  password: password.optional(),
});

/** Where the party is at the given server time. */
export const positionAt = (state: PlaybackState, serverNow: number) =>
  state.paused ? state.position : state.position + Math.max(0, serverNow - state.at) / 1000;
