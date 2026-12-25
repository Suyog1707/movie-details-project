import { api, readJson } from "@/server/api";
import { getUser, requireUser } from "@/server/auth/session";
import { User } from "@/server/models/user";
import { profileSchema } from "@/shared/schemas";

export const GET = api(async () => ({ user: await getUser() }));

export const PATCH = api(async (request) => {
  const user = await requireUser();
  const input = await readJson(request, profileSchema);
  await User.updateOne({ _id: user.id }, { $set: input });
  return { user: { ...user, ...input } };
});
