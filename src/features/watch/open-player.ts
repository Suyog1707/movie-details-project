import { redirect } from "next/navigation";
import { playerUrl } from "@/features/player/messages";
import type { MediaType } from "@/shared/types";
import { loadPlayable } from "./load-playable";

/** Sends the visitor to the player. Anime needs a lookup on the server first, so shows come through here. */
export async function openPlayer(type: MediaType, id: string, season?: string, episode?: string): Promise<never> {
  const { media, anime } = await loadPlayable(type, id, season, episode);
  redirect(playerUrl(media, { anime, autoplay: true, episodeControls: true }));
}
