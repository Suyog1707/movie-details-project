import { api, readJson } from "@/server/api";
import { ApiError } from "@/server/api-error";
import { checkCredentials } from "@/server/auth/accounts";
import { createSession } from "@/server/auth/session";
import { connectDb } from "@/server/db";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { loginSchema } from "@/shared/schemas";

export const POST = api(async (request) => {
  const input = await readJson(request, loginSchema);
  await connectDb();
  await Promise.all([
    rateLimit(`login-ip:${clientIp(request)}`, 50, 15 * 60),
    rateLimit(`login-user:${input.userName}`, 10, 15 * 60),
  ]);
  const userId = await checkCredentials(input.userName, input.password);
  if (!userId) throw new ApiError(401, "Username or password is wrong.");
  await createSession(userId);
});
