/**
 * Safe internal redirect target. Rejects absolute URLs, protocol-relative URLs
 * and anything that is not a plain in-app path, preventing open redirects.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  if (next.includes("\\")) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//")) return fallback;
  return next;
}
