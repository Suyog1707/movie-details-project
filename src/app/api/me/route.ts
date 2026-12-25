import { eq } from "drizzle-orm";
import { api, readJson } from "@/server/api";
import { getUser, requireWriter } from "@/server/auth/session";
import { db } from "@/server/db";
import { users } from "@/server/schema";
import { profileSchema } from "@/shared/schemas";

export const GET = api(async () => ({ user: await getUser() }));

export const PATCH = api(async (request) => {
  const user = await requireWriter();
  const input = await readJson(request, profileSchema);
  await db().update(users).set(input).where(eq(users.id, user.id));
  return { user: { ...user, ...input } };
});
