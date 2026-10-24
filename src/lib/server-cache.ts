/**
 * Short-lived in-memory cache for derived read models (analytics, performance,
 * market history). One cold burst or a revisit within the TTL reuses the same
 * promise instead of repeating the DB work. Failures are never cached, and
 * writes call `invalidateServerData()` so the same instance sees fresh data.
 *
 * Bounded staleness: serverless instances do not share memory, so another warm
 * instance can still serve a value up to TTL. Keep the TTL short (seconds).
 */
interface CacheEntry {
  at: number;
  promise: Promise<unknown>;
}

const entries = new Map<string, CacheEntry>();

export function cachedServer<T>(key: string, load: () => Promise<T>, ttlMs = 10_000): Promise<T> {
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

/** Clears every derived read model after a portfolio write. */
export function invalidateServerData(): void {
  entries.clear();
}
