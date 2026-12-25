import { z } from "zod";
import { api, readJson } from "@/server/api";
import { ApiError } from "@/server/api-error";
import { requireAdmin } from "@/server/auth/session";
import { addTitles, listTitlesForAdmin, removeTitle } from "@/server/services/library";
import { parseTitleLine, type TitleLine } from "@/shared/availability";

const MAX_LINES = 200;
const addSchema = z.object({ text: z.string().trim().min(1, "Enter at least one title").max(20_000) });
const removeSchema = z.object({ type: z.enum(["movie", "tv"]), id: z.number().int().positive() });

export const GET = api(async () => {
  await requireAdmin();
  return { titles: await listTitlesForAdmin() };
});

export const POST = api(async (request) => {
  await requireAdmin();
  const { text } = await readJson(request, addSchema);
  const rows = text.split("\n").map((row) => row.trim()).filter(Boolean);
  if (rows.length > MAX_LINES) throw new ApiError(400, `Add at most ${MAX_LINES} titles at a time.`);
  const lines = new Map<string, TitleLine>();
  const unread: string[] = [];
  for (const row of rows) {
    const line = parseTitleLine(row);
    if (line) lines.set(`${line.type}:${line.id}`, line);
    else unread.push(`${row.slice(0, 60)}: not in the right format`);
  }
  const { added, failed } = await addTitles([...lines.values()]);
  return { added, failed: [...unread, ...failed], titles: await listTitlesForAdmin() };
});

export const DELETE = api(async (request) => {
  await requireAdmin();
  const { type, id } = await readJson(request, removeSchema);
  await removeTitle(type, id);
  return { titles: await listTitlesForAdmin() };
});
