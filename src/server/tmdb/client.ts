import { env } from "../env";

export class TmdbError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`TMDB answered ${status || "nothing"} for ${path}`);
  }
}

const HOUR = 3600;
const isTemporary = (status: number) => status === 0 || status === 429 || status >= 500;

/** Every TMDB call goes through here, so the key stays on the server and answers are cached. */
export async function tmdb<T>(
  path: string,
  params: Record<string, string | number> = {},
  { revalidate = HOUR }: { revalidate?: number } = {},
): Promise<T> {
  const { TMDB_API_KEY, TMDB_BASE_URL } = env("tmdb");
  const url = new URL(`${TMDB_BASE_URL}${path}`);
  url.searchParams.set("api_key", TMDB_API_KEY);
  url.searchParams.set("language", "en-US");
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));

  let status = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    try {
      const response = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(8000) });
      if (response.ok) return (await response.json()) as T;
      status = response.status;
    } catch {
      status = 0;
    }
    if (!isTemporary(status)) break;
  }
  // The full address is never logged, because it holds the key.
  throw new TmdbError(status, path);
}
