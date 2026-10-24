import type { Quote, QuoteFailure } from "./coingecko.ts";

/**
 * Binance public market-data-only endpoints (no API key). Restricted regions
 * may return HTTP 451; that is surfaced as a per-symbol failure, never a price.
 * `ticker/24hr` supplies the last price and the provider's 24h percentage change
 * but no observation timestamp, so observedAt is null and only fetchedAt
 * (retrieval time) is known.
 */
const BASE = "https://data-api.binance.vision";
const TIMEOUT_MS = 8000;
const MAX_SYMBOLS = 40;

export interface BinanceInstrument {
  symbol: string;
  baseAsset: string;
}

function quoteCurrencyOf(symbol: string): string {
  // Only USDT-quoted symbols are accepted by the caller/selector.
  return symbol.endsWith("USDT") ? "USDT" : "UNKNOWN";
}

function baseAssetOf(symbol: string): string {
  return symbol.endsWith("USDT") ? symbol.slice(0, -4) : symbol;
}

export async function fetchBinancePrices(
  symbols: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ quotes: Quote[]; failures: QuoteFailure[] }> {
  const unique = [...new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))].slice(0, MAX_SYMBOLS);
  if (unique.length === 0) return { quotes: [], failures: [] };

  const url = `${BASE}/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(unique))}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let payload: Array<{ symbol?: unknown; lastPrice?: unknown; priceChangePercent?: unknown }>;
  try {
    const res = await fetchImpl(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) {
      const reason =
        res.status === 429
          ? `rate_limited_${res.headers.get("retry-after") ?? "unknown"}`
          : res.status === 451
            ? "restricted_location_451"
            : `provider_http_${res.status}`;
      return { quotes: [], failures: unique.map((s) => ({ instrumentId: s, reason })) };
    }
    payload = (await res.json()) as Array<{ symbol?: unknown; lastPrice?: unknown; priceChangePercent?: unknown }>;
  } catch (error) {
    const reason = (error as { name?: string })?.name === "AbortError" ? "provider_timeout" : "provider_unreachable";
    return { quotes: [], failures: unique.map((s) => ({ instrumentId: s, reason })) };
  } finally {
    clearTimeout(timer);
  }

  const fetchedAt = new Date().toISOString();
  const bySymbol = new Map<string, { price: number; change24h: number | null }>();
  for (const row of Array.isArray(payload) ? payload : []) {
    const price = typeof row.lastPrice === "string" ? Number(row.lastPrice) : Number.NaN;
    if (typeof row.symbol === "string" && Number.isFinite(price) && price > 0) {
      const rawChange = typeof row.priceChangePercent === "string" ? Number(row.priceChangePercent) : Number.NaN;
      bySymbol.set(row.symbol.toUpperCase(), {
        price,
        change24h: Number.isFinite(rawChange) ? rawChange : null,
      });
    }
  }

  const quotes: Quote[] = [];
  const failures: QuoteFailure[] = [];
  for (const symbol of unique) {
    const row = bySymbol.get(symbol);
    if (row === undefined) {
      failures.push({ instrumentId: symbol, reason: "invalid_or_missing_price" });
      continue;
    }
    const currency = quoteCurrencyOf(symbol);
    quotes.push({
      instrumentId: symbol,
      symbol: baseAssetOf(symbol),
      provider: "binance",
      price: row.price,
      change24h: row.change24h,
      currency,
      unit: `1 ${baseAssetOf(symbol)}`,
      source: "binance:/api/v3/ticker/24hr",
      observedAt: null, // not supplied by this endpoint
      fetchedAt,
      stale: false,
    });
  }
  return { quotes, failures };
}

/** Lists TRADING SPOT markets quoted in USDT, for the optional selector. */
export async function fetchBinanceUsdtInstruments(fetchImpl: typeof fetch = fetch): Promise<BinanceInstrument[]> {
  const url = `${BASE}/api/v3/exchangeInfo?permissions=SPOT&symbolStatus=TRADING`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) return [];
    const json = (await res.json()) as { symbols?: Array<{ symbol?: string; status?: string; quoteAsset?: string; baseAsset?: string; permissions?: string[] }> };
    const list = Array.isArray(json.symbols) ? json.symbols : [];
    return list
      .filter(
        (s) =>
          typeof s.symbol === "string" &&
          s.status === "TRADING" &&
          s.quoteAsset === "USDT" &&
          (!s.permissions || s.permissions.includes("SPOT")),
      )
      .map((s) => ({ symbol: s.symbol as string, baseAsset: s.baseAsset ?? baseAssetOf(s.symbol as string) }));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
