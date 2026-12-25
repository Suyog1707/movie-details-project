import { eq, sql } from "drizzle-orm";
import { ApiError } from "./api-error";
import { db } from "./db";
import { rateLimits } from "./schema";

export function clientIp(request: Request) {
  // Vercel sets x-real-ip itself, so a visitor cannot fake it there.
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

const BURST_PER_MINUTE = 2000;
const burst = { minute: 0, calls: new Map<string, number>() };

/**
 * The first line of defence against a flood. It counts in memory only, so refusing a call
 * costs the database nothing. The limit is high because a whole school can share one address.
 */
export function limitBurst(ip: string) {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== burst.minute) {
    burst.minute = minute;
    burst.calls.clear();
  }
  const calls = (burst.calls.get(ip) ?? 0) + 1;
  burst.calls.set(ip, calls);
  if (calls > BURST_PER_MINUTE) throw tooMany(60);
}

const tooMany = (retryAfter: number) =>
  new ApiError(429, "Too many attempts. Wait a few minutes and try again.", undefined, retryAfter);

/** Keys that are over their limit, so repeated calls are refused without asking the database. */
const refused = new Map<string, number>();

/** Starts counting from zero again, for example after a correct password. */
export async function resetLimit(name: string, windowSeconds: number) {
  const window = Math.floor(Date.now() / (windowSeconds * 1000));
  await db().delete(rateLimits).where(eq(rateLimits.key, `${name}:${window}`));
}

/** Allows `limit` calls per key in each time window. The count is shared by all servers. */
export async function rateLimit(name: string, limit: number, windowSeconds: number) {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const window = Math.floor(now / windowMs);
  const key = `${name}:${window}`;
  const expiresAt = (window + 1) * windowMs;
  const retryAfter = Math.ceil((expiresAt - now) / 1000);
  if (refused.has(key)) throw tooMany(retryAfter);
  const [row] = await db()
    .insert(rateLimits)
    .values({ key, count: 1, expiresAt: new Date(expiresAt) })
    .onConflictDoUpdate({ target: rateLimits.key, set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  if (!row || row.count <= limit) return;
  for (const [old, until] of refused) if (until <= now) refused.delete(old);
  refused.set(key, expiresAt);
  throw tooMany(retryAfter);
}
