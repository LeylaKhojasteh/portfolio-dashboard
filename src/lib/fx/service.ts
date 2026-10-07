import { fetchTabdealUsdtIrt, type TabdealRate } from "./tabdeal.ts";

/**
 * Current USD→Toman rate from Tabdeal USDTIRT.
 *
 * Freshness policy (documented): a successful fetch is FRESH for 15 seconds.
 * A trade whose own timestamp is older than 60s is reported as stale, so a
 * repeated fetch of an old trade never appears "Live". After a provider failure
 * a cached rate is served as stale (original timestamps kept); with no cache the
 * rate is unavailable. Never zero/one, never a fabricated timestamp.
 */
const FRESH_MS = 15_000;
const OBSERVED_STALE_MS = 60_000;

let cache: TabdealRate | null = null;
let cachedAt = 0;

export interface CurrentRate {
  rate: number | null;
  currency: "TOMAN" | null;
  source: string | null;
  observedAt: string | null;
  fetchedAt: string | null;
  stale: boolean;
  available: boolean;
  /** Short machine reason when unavailable/stale. */
  failure: string | null;
}

function present(rate: TabdealRate, servedStale: boolean, failure: string | null): CurrentRate {
  const observedAge = rate.observedAt ? Date.now() - Date.parse(rate.observedAt) : 0;
  return {
    rate: rate.rate,
    currency: "TOMAN",
    source: rate.source,
    observedAt: rate.observedAt,
    fetchedAt: rate.fetchedAt,
    stale: servedStale || observedAge > OBSERVED_STALE_MS,
    available: true,
    failure,
  };
}

export async function getCurrentUsdTomanRate(fetchImpl: typeof fetch = fetch): Promise<CurrentRate> {
  const now = Date.now();
  if (cache && now - cachedAt < FRESH_MS) return present(cache, false, null);

  const { rate, failure } = await fetchTabdealUsdtIrt(fetchImpl);
  if (rate) {
    cache = rate;
    cachedAt = now;
    return present(rate, false, null);
  }
  if (cache) return present(cache, true, failure ?? "provider_error");
  return {
    rate: null,
    currency: null,
    source: null,
    observedAt: null,
    fetchedAt: null,
    stale: false,
    available: false,
    failure: failure ?? "provider_error",
  };
}

/** Test-only: clears the cache. */
export function resetFxCache(): void {
  cache = null;
  cachedAt = 0;
}
