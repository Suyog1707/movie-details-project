import { randomInt } from "node:crypto";
import { cache } from "react";
import type { z } from "zod";
import { isEpisodeAvailable } from "@/shared/availability";
import { type createPartySchema, partyCode, type PartyListItem } from "@/shared/party";
import type { PublicUser } from "@/shared/types";
import { ApiError } from "../api-error";
import { connectDb } from "../db";
import { Party } from "../models/party";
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
  const party = await Party.create({
    code: newCode(),
    host: host.id,
    hostName: host.displayName,
    isPublic,
    mediaType: type,
    mediaId: id,
    ...(type === "tv" ? { season, episode } : {}),
    title: title.title,
    backdrop: title.backdrop ?? undefined,
    seasons: title.seasons,
    limits,
    activeAt: new Date(),
  });
  return party.code;
}

/** What someone with the link sees before joining. */
export const getInvite = cache(async (code: string) => {
  if (!partyCode.safeParse(code).success) return null;
  await connectDb();
  const party = await Party.findOne({ code }).lean();
  return party && { code, title: party.title, backdrop: party.backdrop ?? null, hostName: party.hostName };
});

export async function listPublicParties(): Promise<PartyListItem[]> {
  const parties = await Party.find({ isPublic: true, memberCount: { $gt: 0 } })
    .sort({ activeAt: -1 })
    .limit(50)
    .lean();
  return parties.map((party) => ({
    code: party.code,
    title: party.title,
    backdrop: party.backdrop ?? null,
    type: party.mediaType,
    season: party.season ?? undefined,
    episode: party.episode ?? undefined,
    hostName: party.hostName,
    memberCount: party.memberCount,
  }));
}
