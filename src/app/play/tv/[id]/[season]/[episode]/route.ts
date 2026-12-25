import { openPlayer } from "@/features/watch/open-player";

export async function GET(_request: Request, { params }: RouteContext<"/play/tv/[id]/[season]/[episode]">) {
  const { id, season, episode } = await params;
  return openPlayer("tv", id, season, episode);
}
