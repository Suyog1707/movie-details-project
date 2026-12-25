import { api } from "@/server/api";
import { requireWriter } from "@/server/auth/session";
import { type MediaContext, readMedia } from "@/server/route-params";
import { addSaved, readList, removeSaved } from "@/server/services/saved";

type Context = MediaContext & { params: Promise<{ list: string }> };

const read = async (context: Context) => {
  const [user, { type, id }, { list }] = await Promise.all([requireWriter(), readMedia(context), context.params]);
  return [readList(list), user.id, type, id] as const;
};

export const PUT = api<Context>(async (_request, context) => addSaved(...(await read(context))));

export const DELETE = api<Context>(async (_request, context) => removeSaved(...(await read(context))));
