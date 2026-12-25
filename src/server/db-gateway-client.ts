import http from "node:http";
import https from "node:https";

type Answer = { rows: unknown[] };
type Query = { sql: string; params: unknown[]; method: "all" | "execute" };

const TIMEOUT_MS = 10_000;
// Kept open between queries, so only the first one pays for the secure handshake.
// An idle one is dropped before the other side does it, so we do not pick a dead one.
const keep = { keepAlive: true, timeout: 4000 };
const agents = { "http:": new http.Agent(keep), "https:": new https.Agent(keep) };
/** Safe to send twice: reading, and counting an attempt. */
const REPEATABLE = /^(select\b|insert into "rate_limits")/i;

/** Sends queries to the database gateway (see `gateway/`). */
export function askGateway(address: string, secret: string) {
  const url = new URL("/query", address);
  // Node's own client, because Next.js caches what goes through `fetch`.
  const { request } = url.protocol === "https:" ? https : http;

  const ask = (query: Query) =>
    new Promise<Answer>((resolve, reject) => {
      const body = JSON.stringify(query);
      const outgoing = request(url, {
        method: "POST",
        agent: agents[url.protocol as keyof typeof agents],
        timeout: TIMEOUT_MS,
        headers: {
          authorization: `Bearer ${secret}`,
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
        },
      });
      outgoing.on("timeout", () => outgoing.destroy(new Error("The database gateway did not answer in time")));
      outgoing.on("error", reject);
      outgoing.on("response", async (response) => {
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of response) chunks.push(chunk as Buffer);
          if (response.statusCode !== 200) throw new Error(`The database gateway answered ${response.statusCode}`);
          resolve(JSON.parse(Buffer.concat(chunks).toString()) as Answer);
        } catch (error) {
          reject(error as Error);
        }
      });
      outgoing.end(body);
    });

  return async (sql: string, params: unknown[], method: Query["method"]) => {
    const query = { sql, params, method };
    try {
      return await ask(query);
    } catch (error) {
      // An idle connection can be closed just as we use it.
      if ((error as NodeJS.ErrnoException).code !== "ECONNRESET" || !REPEATABLE.test(sql)) throw error;
      return ask(query);
    }
  };
}
