import { randomInt } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import { cache } from "react";
import type { z } from "zod";
import { type createPartySchema, partyCode, type PartyListItem, type partyVideoSchema } from "@/shared/party";
import type { PublicUser } from "@/shared/types";
import { ApiError } from "../api-error";
import { hashPassword } from "../auth/password";
import { db } from "../db";
import { parties } from "../schema";
import { getTitle } from "../tmdb/title";

// Letters and digits that are easy to confuse (l, o, 0, 1) are left out.
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const newCode = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** Checks the title and episode, and returns what a party keeps about them. */
async function describeVideo({ type, id, season, episode }: z.infer<typeof partyVideoSchema>) {
  const title = await getTitle(type, id);
  if (!title) throw new ApiError(404, "We couldn't find that title.");
  const chosen = { season: season ?? title.seasons[0]?.number, episode: episode ?? 1 };
  if (type === "tv") {
    const known = title.seasons.find((item) => item.number === chosen.season);
    if (!known || chosen.episode > known.episodeCount) throw new ApiError(404, "That episode doesn't exist.");
  }
  return {
    mediaType: type,
    mediaId: id,
    ...(type === "tv" ? { season: chosen.season, episode: chosen.episode } : { season: null, episode: null }),
    title: title.title,
    backdrop: title.backdrop,
    seasons: title.seasons,
    // No limits: every episode can be picked.
    limits: [],
  };
}

export async function createParty(host: PublicUser, input: z.infer<typeof createPartySchema>) {
  const { name, password } = input;
  const video = await describeVideo(input);
  const code = newCode();
  await db().insert(parties).values({
    code,
    hostId: host.id,
    hostName: host.displayName,
    name: name || null,
    passwordHash: password ? await hashPassword(password) : null,
    isPublic: !password,
    ...video,
  });
  return code;
}

/** Saves a new title for a running party. The party server then tells everyone. */
export async function changePartyVideo(host: PublicUser, code: string, input: z.infer<typeof partyVideoSchema>) {
  const video = await describeVideo(input);
  const changed = await db()
    .update(parties)
    .set(video)
    .where(and(eq(parties.code, code), eq(parties.hostId, host.id)))
    .returning({ code: parties.code });
  if (changed.length === 0) throw new ApiError(403, "Only the host can change the video.");
}

/** What someone with the link sees before joining. */
export const getInvite = cache(async (code: string) => {
  if (!partyCode.safeParse(code).success) return null;
  const [party] = await db()
    .select()
    .from(parties)
    .where(eq(parties.code, code));
  if (!party) return null;
  const { title, backdrop, hostId, hostName, name, passwordHash } = party;
  return { code, title, backdrop, hostId, hostName, name: name ?? title, locked: passwordHash !== null };
});

export async function listPublicParties(): Promise<PartyListItem[]> {
  const rows = await db()
    .select()
    .from(parties)
    .where(gt(parties.memberCount, 0))
    .orderBy(desc(parties.activeAt))
    .limit(50);
  return rows.map((party) => ({
    code: party.code,
    name: party.name ?? party.title,
    locked: party.passwordHash !== null,
    title: party.title,
    backdrop: party.backdrop,
    type: party.mediaType,
    season: party.season ?? undefined,
    episode: party.episode ?? undefined,
    hostName: party.hostName,
    memberCount: party.memberCount,
  }));
}
