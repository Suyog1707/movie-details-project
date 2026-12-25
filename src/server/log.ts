import { DrizzleQueryError } from "drizzle-orm";

/** A failed query carries all its values, such as password hashes. Only the reason may be logged. */
export const loggable = (error: unknown) =>
  error instanceof DrizzleQueryError ? `Database query failed: ${error.cause?.message ?? "unknown reason"}` : error;
