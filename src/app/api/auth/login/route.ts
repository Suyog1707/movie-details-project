import { api, readJson } from "@/server/api";
import { ApiError } from "@/server/api-error";
import { checkCredentials } from "@/server/auth/accounts";
import { createSession } from "@/server/auth/session";
import { clientIp, rateLimit, resetLimit } from "@/server/rate-limit";
import { loginSchema } from "@/shared/schemas";

const WINDOW = 15 * 60;

export const POST = api(async (request) => {
  const input = await readJson(request, loginSchema);
  const ip = clientIp(request);
  const userName = input.userName.toLowerCase();
  // The strict limit is for one account from one address. If it were for the account alone,
  // anybody could lock its owner out. The others are higher and stop larger attacks.
  const tries = `login:${userName}:${ip}`;
  await rateLimit(tries, 10, WINDOW);
  await rateLimit(`login-ip:${ip}`, 600, WINDOW);
  await rateLimit(`login-user:${userName}`, 200, WINDOW);
  const userId = await checkCredentials(input.userName, input.password);
  if (!userId) throw new ApiError(401, "Username or password is wrong.");
  await Promise.all([createSession(userId), resetLimit(tries, WINDOW)]);
});
