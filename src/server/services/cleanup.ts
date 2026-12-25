import { lt } from "drizzle-orm";
import { db } from "../db";
import { parties, rateLimits, sessions } from "../schema";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Removes rows that no longer mean anything. The party server runs it now and then. */
export async function removeExpired() {
  const now = new Date();
  await db().delete(sessions).where(lt(sessions.expiresAt, now));
  await db().delete(rateLimits).where(lt(rateLimits.expiresAt, now));
  await db().delete(parties).where(lt(parties.activeAt, new Date(now.getTime() - DAY_MS)));
}
