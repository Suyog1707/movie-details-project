import { api } from "@/server/api";
import { requireUser } from "@/server/auth/session";
import { getSaved, readList } from "@/server/services/saved";

export const GET = api<{ params: Promise<{ list: string }> }>(async (_request, { params }) => {
  const [user, { list }] = await Promise.all([requireUser(), params]);
  return { items: await getSaved(readList(list), user.id) };
});
