import { resolveInstrument, type QuoteInstrument } from "./instruments.ts";
import { fetchQuotes, type Quote, type QuoteFailure } from "./coingecko.ts";
import { fetchBinancePrices } from "./binance.ts";

/**
 * Freshness policy (shared, documented): a quote is FRESH for 15 seconds after
 * fetch. Within that window it is served from the in-memory cache to avoid
 * duplicate provider calls across cards/users. After a provider failure a
 * previously cached quote may be returned as `stale` (original timestamps kept);
 * it is never relabelled fresh and never replaced with zero.
 */
const FRESH_MS = 15_000;

const cache = new Map<string, Quote>();
/** Identical in-flight requests (same instrument set) share one provider call. */
const inFlight = new Map<string, Promise<QuotesResult>>();

export interface QuotesResult {
  quotes: Quote[];
  failures: QuoteFailure[];
}

export interface QuotesRequest {
  /** Curated slugs resolved via the existing explicit instrument map. */
  slugs?: string[];
  /** Canonical Binance spot symbols (e.g. "BTCUSDT") chosen explicitly. */
  binanceSymbols?: string[];
}

export async function getQuotes(
  request: QuotesRequest,
  fetchImpl: typeof fetch = fetch,
): Promise<QuotesResult> {
  const slugs = [...new Set((request.slugs ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
  const symbols = [...new Set((request.binanceSymbols ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean))].slice(0, 20);

  const key = `cg:${[...slugs].sort().join(",")}|bn:${[...symbols].sort().join(",")}`;
  const pending = inFlight.get(key);
  if (pending) return pending;

  const requestPromise = loadQuotes(slugs, symbols, fetchImpl);
  inFlight.set(key, requestPromise);
  try {
    return await requestPromise;
  } finally {
    if (inFlight.get(key) === requestPromise) inFlight.delete(key);
  }
}

async function loadQuotes(
  slugs: string[],
  symbols: string[],
  fetchImpl: typeof fetch,
): Promise<QuotesResult> {
  const now = Date.now();
  const fresh: Quote[] = [];
  const failures: QuoteFailure[] = [];

  const cgToFetch: QuoteInstrument[] = [];
  for (const slug of slugs) {
    const instrument = resolveInstrument(slug);
    if (!instrument) {
      failures.push({ instrumentId: slug, reason: "unsupported_instrument" });
      continue;
    }
    const key = `cg:${instrument.slug}`;
    const cached = cache.get(key);
    if (cached && now - Date.parse(cached.fetchedAt) < FRESH_MS) fresh.push(cached);
    else cgToFetch.push(instrument);
  }

  const bnToFetch: string[] = [];
  for (const symbol of symbols) {
    const key = `bn:${symbol}`;
    const cached = cache.get(key);
    if (cached && now - Date.parse(cached.fetchedAt) < FRESH_MS) fresh.push(cached);
    else bnToFetch.push(symbol);
  }

  if (cgToFetch.length > 0) {
    const result = await fetchQuotes(cgToFetch, fetchImpl);
    for (const quote of result.quotes) cache.set(`cg:${quote.instrumentId}`, quote);
    fresh.push(...result.quotes);
    for (const failure of result.failures) {
      const cached = cache.get(`cg:${failure.instrumentId}`);
      if (cached) fresh.push({ ...cached, stale: true });
      else failures.push(failure);
    }
  }

  if (bnToFetch.length > 0) {
    const result = await fetchBinancePrices(bnToFetch, fetchImpl);
    for (const quote of result.quotes) cache.set(`bn:${quote.instrumentId}`, quote);
    fresh.push(...result.quotes);
    for (const failure of result.failures) {
      const cached = cache.get(`bn:${failure.instrumentId}`);
      if (cached) fresh.push({ ...cached, stale: true });
      else failures.push(failure);
    }
  }

  return { quotes: fresh, failures };
}

/** Test-only: clears the shared cache. */
export function resetQuoteCache(): void {
  cache.clear();
  inFlight.clear();
}
