import { api, readJson } from "@/server/api";
import { ApiError } from "@/server/api-error";
import { requireWriter } from "@/server/auth/session";
import { rateLimit } from "@/server/rate-limit";
import { changePartyVideo } from "@/server/services/parties";
import { partyCode, partyVideoSchema } from "@/shared/party";

export const PUT = api(async (request, { params }: RouteContext<"/api/parties/[code]">) => {
  const user = await requireWriter();
  const { code } = await params;
  if (!partyCode.safeParse(code).success) throw new ApiError(404, "That party doesn't exist.");
  const input = await readJson(request, partyVideoSchema);
  await rateLimit(`party-video:${user.id}`, 60, 60 * 60);
  await changePartyVideo(user, code, input);
});
