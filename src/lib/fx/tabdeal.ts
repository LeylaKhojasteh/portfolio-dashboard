/**
 * Tabdeal public market-data integration for the current USD→Toman rate.
 *
 * Documented public endpoint (no API key): GET /r/api/v1/trades?symbol=USDTIRT
 * Market (verified via exchangeInfo): symbol "USDTIRT", tabdealSymbol "USDT_IRT",
 * baseAsset USDT, quoteAsset IRT, status TRADING. The `price` field is the IRT
 * price of 1 USDT and is consistent with the public order book (depth); the
 * `quoteQty` field is unreliable and is NOT used.
 *
 * Unit policy: the owner approved the accounting convention 1 USDT = 1 USD, so
 * the USDTIRT price is used directly as Toman per USD (IRT treated as Toman,
 * 1:1 — no factor applied).
 */
const BASE = "https://api1.tabdeal.org/r/api/v1";
const TIMEOUT_MS = 8000;

export interface TabdealRate {
  /** IRT (Toman) price of 1 USDT. */
  rate: number;
  source: string;
  /** Trade timestamp (provider observation time), or null if unusable. */
  observedAt: string | null;
  /** Retrieval time. */
  fetchedAt: string;
}

export interface TabdealResult {
  rate: TabdealRate | null;
  failure?: string;
}

export async function fetchTabdealUsdtIrt(fetchImpl: typeof fetch = fetch): Promise<TabdealResult> {
  const url = `${BASE}/trades?symbol=USDTIRT&limit=10`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let payload: Array<{ price?: unknown; time?: unknown }>;
  try {
    const res = await fetchImpl(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) {
      const reason =
        res.status === 429
          ? `rate_limited_${res.headers.get("retry-after") ?? "unknown"}`
          : res.status === 451
            ? "restricted_location_451"
            : `provider_http_${res.status}`;
      return { rate: null, failure: reason };
    }
    payload = (await res.json()) as Array<{ price?: unknown; time?: unknown }>;
  } catch (error) {
    const reason = (error as { name?: string })?.name === "AbortError" ? "provider_timeout" : "provider_unreachable";
    return { rate: null, failure: reason };
  } finally {
    clearTimeout(timer);
  }

  // Pick the trade with the greatest actual timestamp — not array order.
  let bestPrice: number | null = null;
  let bestTime = -Infinity;
  for (const row of Array.isArray(payload) ? payload : []) {
    const price = typeof row.price === "string" ? Number(row.price) : Number.NaN;
    const time = typeof row.time === "number" ? row.time : Number.NaN;
    if (Number.isFinite(price) && price > 0 && Number.isFinite(time) && time > bestTime) {
      bestPrice = price;
      bestTime = time;
    }
  }
  if (bestPrice === null) return { rate: null, failure: "invalid_or_missing_price" };

  return {
    rate: {
      rate: bestPrice,
      source: "tabdeal:/r/api/v1/trades?symbol=USDTIRT",
      observedAt: new Date(bestTime).toISOString(),
      fetchedAt: new Date().toISOString(),
    },
  };
}
