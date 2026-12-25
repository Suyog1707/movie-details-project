/** Only allows paths on this site, so a login link cannot send people elsewhere. */
export function safeNext(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

export const loginHref = (next: string) => `/login?next=${encodeURIComponent(next)}`;
