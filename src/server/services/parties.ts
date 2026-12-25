import { randomInt } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import { cache } from "react";
import type { z } from "zod";
import { isEpisodeAvailable } from "@/shared/availability";
import { type createPartySchema, partyCode, type PartyListItem } from "@/shared/party";
import type { PublicUser } from "@/shared/types";
import { ApiError } from "../api-error";
import { db } from "../db";
import { parties } from "../schema";
import { getTitle } from "../tmdb/title";
import { getAvailability } from "./library";

// Letters and digits that are easy to confuse (l, o, 0, 1) are left out.
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const newCode = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export async function createParty(host: PublicUser, input: z.infer<typeof createPartySchema>) {
  const { type, id, season, episode, isPublic } = input;
  const [title, limits] = await Promise.all([getTitle(type, id), getAvailability(type, id)]);
  if (!title || !limits) throw new ApiError(404, "Our server doesn't have this title.");
  if (type === "tv") {
    const known = title.seasons.find((item) => item.number === season);
    if (!season || !episode || !known || episode > known.episodeCount || !isEpisodeAvailable(limits, season, episode)) {
      throw new ApiError(404, "Our server doesn't have this episode.");
    }
  }
  const code = newCode();
  await db().insert(parties).values({
    code,
    hostId: host.id,
    hostName: host.displayName,
    isPublic,
    mediaType: type,
    mediaId: id,
    ...(type === "tv" ? { season, episode } : {}),
    title: title.title,
    backdrop: title.backdrop,
    seasons: title.seasons,
    limits,
  });
  return code;
}

/** What someone with the link sees before joining. */
export const getInvite = cache(async (code: string) => {
  if (!partyCode.safeParse(code).success) return null;
  const [party] = await db()
    .select({ code: parties.code, title: parties.title, backdrop: parties.backdrop, hostName: parties.hostName })
    .from(parties)
    .where(eq(parties.code, code));
  return party ?? null;
});

export async function listPublicParties(): Promise<PartyListItem[]> {
  const rows = await db()
    .select()
    .from(parties)
    .where(and(eq(parties.isPublic, true), gt(parties.memberCount, 0)))
    .orderBy(desc(parties.activeAt))
    .limit(50);
  return rows.map((party) => ({
    code: party.code,
    title: party.title,
    backdrop: party.backdrop,
    type: party.mediaType,
    season: party.season ?? undefined,
    episode: party.episode ?? undefined,
    hostName: party.hostName,
    memberCount: party.memberCount,
  }));
}
