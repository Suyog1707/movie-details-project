import { api, readJson } from "@/server/api";
import { registerAccount } from "@/server/auth/accounts";
import { createSession } from "@/server/auth/session";
import { connectDb } from "@/server/db";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { registerSchema } from "@/shared/schemas";

export const POST = api(async (request) => {
  const input = await readJson(request, registerSchema);
  await connectDb();
  await rateLimit(`register:${clientIp(request)}`, 10, 60 * 60);
  await createSession(await registerAccount(input));
});
