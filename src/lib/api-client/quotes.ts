export interface QuoteDto {
  instrumentId: string;
  symbol: string;
  provider: string;
  price: number;
  /** Percent change over the provider's 24h window; null when unavailable. */
  change24h: number | null;
  currency: string;
  unit: string;
  source: string;
  /** Provider observation time (may be null). */
  observedAt: string | null;
  /** When we fetched it — distinct from observedAt. */
  fetchedAt: string;
  /** True when a cached quote is shown after a provider failure. */
  stale: boolean;
}

export interface QuoteFailureDto {
  instrumentId: string;
  reason: string;
}

export async function getQuotes(
  slugs: string[],
  binanceSymbols: string[] = [],
): Promise<{ quotes: QuoteDto[]; failures: QuoteFailureDto[] }> {
  const uniqueSlugs = [...new Set(slugs.filter(Boolean))].slice(0, 20);
  const uniqueSymbols = [...new Set(binanceSymbols.filter(Boolean))].slice(0, 20);
  if (uniqueSlugs.length === 0 && uniqueSymbols.length === 0) return { quotes: [], failures: [] };
  const params = new URLSearchParams();
  if (uniqueSlugs.length) params.set("symbols", uniqueSlugs.join(","));
  if (uniqueSymbols.length) params.set("binance", uniqueSymbols.join(","));
  // Public data with a 15s Cache-Control; letting the browser reuse it matches
  // the poll interval and avoids a needless function invocation per poll.
  const res = await fetch(`/api/quotes?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch quotes");
  const json = await res.json();
  return json.data;
}

export interface InstrumentOption {
  symbol: string;
  baseAsset: string;
}

/** Optional Binance USDT instrument search for the asset form. */
export async function searchInstruments(query: string): Promise<{ available: boolean; symbols: InstrumentOption[] }> {
  const res = await fetch(`/api/instruments?q=${encodeURIComponent(query)}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch instruments");
  const json = await res.json();
  return json.data;
}
