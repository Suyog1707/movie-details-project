/** An error response from our own API, with a message ready to show. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function request<T = { ok: true }>(
  path: string,
  options: { method?: string; body?: unknown; keepalive?: boolean; signal?: AbortSignal } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      keepalive: options.keepalive,
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new RequestError(0, "Connection failed. Check your internet and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new RequestError(
      response.status,
      data?.message ?? "Something failed. Please try again.",
      data?.fields,
    );
  }
  return data as T;
}
