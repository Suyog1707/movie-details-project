import { ApiError } from "./api-error";
import { RateLimit } from "./models/rate-limit";

export function clientIp(request: Request) {
  // Vercel sets x-real-ip itself, so a visitor cannot fake it there.
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/** Allows `limit` calls per key in each time window. The count is shared by all servers. */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const windowMs = windowSeconds * 1000;
  const window = Math.floor(Date.now() / windowMs);
  const entry = await RateLimit.findOneAndUpdate(
    { _id: `${key}:${window}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) } },
    { upsert: true, returnDocument: "after" },
  ).lean();
  if (entry && entry.count > limit) {
    throw new ApiError(429, "Too many attempts. Wait a few minutes and try again.");
  }
}
