import { api, readJson } from "@/server/api";
import { requireUser, requireWriter } from "@/server/auth/session";
import { type MediaContext, readMedia } from "@/server/route-params";
import { deleteProgress, getProgress, saveProgress } from "@/server/services/progress";
import { progressSchema } from "@/shared/schemas";

export const GET = api<MediaContext>(async (_request, context) => {
  const [user, { type, id }] = await Promise.all([requireUser(), readMedia(context)]);
  return { progress: await getProgress(user.id, type, id) };
});

export const PUT = api<MediaContext>(async (request, context) => {
  const [user, { type, id }] = await Promise.all([requireWriter(), readMedia(context)]);
  await saveProgress(user.id, type, id, await readJson(request, progressSchema));
});

export const DELETE = api<MediaContext>(async (_request, context) => {
  const [user, { type, id }] = await Promise.all([requireWriter(), readMedia(context)]);
  await deleteProgress(user.id, type, id);
});
