import { api, readJson } from "@/server/api";
import { requireUser, requireWriter } from "@/server/auth/session";
import { rateLimit } from "@/server/rate-limit";
import { createParty, listPublicParties } from "@/server/services/parties";
import { createPartySchema } from "@/shared/party";

export const GET = api(async () => {
  await requireUser();
  return { parties: await listPublicParties() };
});

export const POST = api(async (request) => {
  const user = await requireWriter();
  const input = await readJson(request, createPartySchema);
  await rateLimit(`party:${user.id}`, 30, 60 * 60);
  return { code: await createParty(user, input) };
});
