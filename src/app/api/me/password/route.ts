import { api, readJson } from "@/server/api";
import { ApiError } from "@/server/api-error";
import { checkCredentials, setPassword } from "@/server/auth/accounts";
import { endOtherSessions, requireWriter } from "@/server/auth/session";
import { rateLimit } from "@/server/rate-limit";
import { passwordSchema } from "@/shared/schemas";

export const PUT = api(async (request) => {
  const user = await requireWriter();
  const input = await readJson(request, passwordSchema);
  await rateLimit(`password:${user.id}`, 10, 15 * 60);
  if (!(await checkCredentials(user.userName, input.currentPassword))) {
    throw new ApiError(400, "Your current password is wrong.", {
      currentPassword: "This password is wrong",
    });
  }
  await setPassword(user.id, input.newPassword);
  await endOtherSessions(user.id);
});
