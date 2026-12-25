import { z } from "zod";
import { ApiError } from "./api-error";

const NO_STORE = { "Cache-Control": "private, no-store" };

function assertSameOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    throw new ApiError(403, "This request came from another site.");
  }
}

/** Wraps a route handler: same-origin check, JSON output and consistent errors. */
export function api<Context>(handler: (request: Request, context: Context) => Promise<unknown>) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      assertSameOrigin(request);
      const body = await handler(request, context);
      return Response.json(body ?? { ok: true }, { headers: NO_STORE });
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json(
          { message: error.message, fields: error.fields },
          { status: error.status, headers: NO_STORE },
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
      console.error("API error", new URL(request.url).pathname, error);
      return Response.json(
        { message: "Something failed on our side. Please try again." },
        { status: 500, headers: NO_STORE },
      );
    }
  };
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T) {
  const body = await request.json().catch(() => {
    throw new ApiError(400, "The request was not valid JSON.");
  });
  return schema.parse(body) as z.infer<T>;
}
