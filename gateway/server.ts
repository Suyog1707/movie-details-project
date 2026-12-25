import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { type Pool, type QueryConfig, types } from "pg";
import { z } from "zod";

const MAX_BODY = 512 * 1024;
const MAX_CONNECTIONS = 200;

const querySchema = z.object({
  sql: z.string().min(1).max(100_000),
  params: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).max(20_000),
  method: z.enum(["all", "execute"]),
});

// Drizzle reads dates and times as text, and converts them itself.
const TIME_TYPES = new Set([1082, 1083, 1114, 1184, 1186, 1266, 1115, 1182, 1185, 1187, 1231]);
const parsers = {
  getTypeParser: ((id: number, format?: "text") =>
    TIME_TYPES.has(id) ? (value: string) => value : types.getTypeParser(id, format)) as typeof types.getTypeParser,
};

const digest = (text: string) => createHash("sha256").update(text).digest();

async function readBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString();
}

/**
 * The only way to the database from outside the server. It runs queries for callers who know
 * the secret, as a database user that owns nothing but the CineVerse database.
 */
export function createGateway({ pool, secret }: { pool: Pool; secret: string }) {
  const expected = digest(`Bearer ${secret}`);

  function answer(response: ServerResponse, status: number, body: unknown) {
    // Closing after an error also stops a sender whose body we did not read.
    const headers = { "content-type": "application/json", "cache-control": "no-store" };
    response.writeHead(status, status === 200 ? headers : { ...headers, connection: "close" }).end(JSON.stringify(body));
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (request.method === "GET" && request.url === "/health") {
      await pool.query("select 1");
      return answer(response, 200, { ok: true });
    }
    // Checked before anything else is read. The comparison takes the same time for every guess.
    if (!timingSafeEqual(digest(request.headers.authorization ?? ""), expected)) return answer(response, 401, {});
    if (request.method !== "POST" || request.url !== "/query") return answer(response, 404, {});
    const body = await readBody(request);
    if (body === null) return answer(response, 413, {});
    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      return answer(response, 400, {});
    }
    const query = querySchema.safeParse(input);
    if (!query.success) return answer(response, 400, {});
    const { sql, params, method } = query.data;
    const { rows } = await pool.query({
      text: sql,
      values: params,
      types: parsers,
      // One statement per request, with the values apart from the text.
      queryMode: "extended",
      ...(method === "all" ? { rowMode: "array" } : {}),
    } as QueryConfig);
    answer(response, 200, { rows });
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error: Error) => {
      console.error("Query failed:", error.message);
      if (!response.headersSent) answer(response, 500, {});
    });
  });
  server.maxConnections = MAX_CONNECTIONS;
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  // Longer than the website keeps a connection open, so the website is the one that closes it.
  server.keepAliveTimeout = 60_000;
  return server;
}
