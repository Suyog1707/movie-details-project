import { api, readJson } from "@/server/api";
import { registerAccount } from "@/server/auth/accounts";
import { createSession } from "@/server/auth/session";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { registerSchema } from "@/shared/schemas";

export const POST = api(async (request) => {
  const input = await readJson(request, registerSchema);
  // A class can share one address, so this leaves room for everybody in it.
  await rateLimit(`register:${clientIp(request)}`, 200, 60 * 60);
  await createSession(await registerAccount(input));
});
