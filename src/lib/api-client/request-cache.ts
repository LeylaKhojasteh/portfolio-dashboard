/**
 * Tiny client-side request cache. Its job is to collapse the duplicate calls
 * the dashboard makes (two allocation cards, KPI + performance chart) into one
 * network request, and to avoid refetching unchanged data on quick navigation.
 *
 * Entries expire after a short TTL, failures are evicted immediately so Retry
 * always retries, and mutations call `invalidatePortfolioData()`.
 */
interface CacheEntry {
  at: number;
  promise: Promise<unknown>;
}

const entries = new Map<string, CacheEntry>();
const DEFAULT_TTL_MS = 10_000;

export function cachedRequest<T>(
  key: string,
  load: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
): Promise<T> {
  const now = Date.now();
  const hit = entries.get(key);
  if (hit && now - hit.at < ttlMs) return hit.promise as Promise<T>;

  const promise = load();
  entries.set(key, { at: now, promise });
  promise.catch(() => {
    if (entries.get(key)?.promise === promise) entries.delete(key);
  });
  return promise;
}

export function invalidateRequests(prefix: string): void {
  for (const key of entries.keys()) {
    if (key.startsWith(prefix)) entries.delete(key);
  }
}

/** Any write to a portfolio invalidates every derived dashboard dataset. */
export function invalidatePortfolioData(): void {
  invalidateRequests("allocation:");
  invalidateRequests("allocation-snapshot:");
  invalidateRequests("analytics:");
  invalidateRequests("performance:");
}
