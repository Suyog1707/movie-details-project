import { api } from "@/server/api";
import { requireUser } from "@/server/auth/session";
import { listProgress } from "@/server/services/progress";

export const GET = api(async () => {
  const user = await requireUser();
  return { entries: await listProgress(user.id) };
});
