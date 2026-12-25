import { z } from "zod";
import { ApiError } from "./api-error";
import { loggable } from "./log";
import { clientIp, limitBurst, rateLimit } from "./rate-limit";

const NO_STORE = { "Cache-Control": "private, no-store" };
/** The CDN answers for this long, then refreshes in the background. */
const shared = (seconds: number) => ({
  "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 24}`,
});

const PUBLIC_PER_MINUTE = 600;
const MAX_BODY_BYTES = 64 * 1024;

function assertSameOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    throw new ApiError(403, "This request came from another site.");
  }
}

type Handler<Context> = (request: Request, context: Context) => Promise<unknown>;

/** Wraps a route handler: same-origin check, JSON output and consistent errors. */
export const api = <Context>(handler: Handler<Context>) => wrap(handler, NO_STORE);

/** For answers that are the same for every visitor. Never use it with user data. */
export const publicApi = <Context>(handler: Handler<Context>, freshForSeconds = 3600) =>
  wrap<Context>(async (request, context) => {
    // Cached answers never get here, so this counts only calls that make us ask TMDB or the database.
    await rateLimit(`public:${clientIp(request)}`, PUBLIC_PER_MINUTE, 60);
    return handler(request, context);
  }, shared(freshForSeconds));

function wrap<Context>(handler: Handler<Context>, headers: Record<string, string>) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      limitBurst(clientIp(request));
      assertSameOrigin(request);
      const body = await handler(request, context);
      return Response.json(body ?? { ok: true }, { headers });
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json(
          { message: error.message, fields: error.fields },
          {
            status: error.status,
            headers: error.retryAfter ? { ...NO_STORE, "Retry-After": String(error.retryAfter) } : NO_STORE,
          },
        );
      }
      if (error instanceof z.ZodError) {
        const fields = Object.fromEntries(
          error.issues.map((issue) => [issue.path.join(".") || "form", issue.message]),
        );
        return Response.json(
          { message: "Check the highlighted fields.", fields },
          { status: 400, headers: NO_STORE },
        );
      }
      console.error("API error", new URL(request.url).pathname, loggable(error));
      return Response.json(
        { message: "Something failed on our side. Please try again." },
        { status: 500, headers: NO_STORE },
      );
    }
  };
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T) {
  const text = await readText(request);
  // Postgres cannot store this character, so it would fail there.
  if (/\0|\\u0000/.test(text)) throw new ApiError(400, "The text contains a character we can't save.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ApiError(400, "The request was not valid JSON.");
  }
  return schema.parse(body) as z.infer<T>;
}

/** Stops reading as soon as the body is too large, so nobody can fill the server's memory. */
async function readText(request: Request) {
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, "That is too much to send at once.");
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}
