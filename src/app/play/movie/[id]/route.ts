import { openPlayer } from "@/features/watch/open-player";

export async function GET(_request: Request, { params }: RouteContext<"/play/movie/[id]">) {
  return openPlayer("movie", (await params).id);
}
