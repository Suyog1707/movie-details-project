import { isMediaType, parseId } from "@/shared/media";
import { ApiError } from "./api-error";

export type MediaContext = { params: Promise<{ type: string; id: string }> };

export async function readMedia({ params }: MediaContext) {
  const { type, id: rawId } = await params;
  const id = parseId(rawId);
  if (!isMediaType(type) || !id) throw new ApiError(404, "We couldn't find that title.");
  return { type, id };
}
