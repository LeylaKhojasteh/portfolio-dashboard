import type { QuoteInstrument } from "./instruments.ts";

/**
 * Quote contract. `observedAt` is the provider's observation time (if supplied);
 * `fetchedAt` is when we fetched it — they are not the same thing. `stale`
 * means the value is a previously cached quote shown after a provider failure.
 */
export interface Quote {
  instrumentId: string;
  symbol: string;
  provider: string;
  price: number;
  /** Percent change over the provider's 24h window; null when unavailable. */
  change24h: number | null;
  currency: string;
  unit: string;
  source: string;
  observedAt: string | null;
  fetchedAt: string;
  stale: boolean;
}

export interface QuoteFailure {
  instrumentId: string;
  reason: string;
}

const TIMEOUT_MS = 8000;

/** Fetches quotes for the given instruments. `fetchImpl` is injectable for tests. */
export async function fetchQuotes(
  instruments: QuoteInstrument[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ quotes: Quote[]; failures: QuoteFailure[] }> {
  if (instruments.length === 0) return { quotes: [], failures: [] };

  const ids = instruments.map((i) => i.providerId).join(",");
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_last_updated_at=true&include_24hr_change=true`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let payload: Record<string, { usd?: unknown; last_updated_at?: unknown; usd_24h_change?: unknown }>;
  try {
    const response = await fetchImpl(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!response.ok) {
      return { quotes: [], failures: instruments.map((i) => ({ instrumentId: i.slug, reason: `provider_http_${response.status}` })) };
    }
    payload = (await response.json()) as Record<string, { usd?: unknown; last_updated_at?: unknown; usd_24h_change?: unknown }>;
  } catch (error) {
    const reason = (error as { name?: string })?.name === "AbortError" ? "provider_timeout" : "provider_unreachable";
    return { quotes: [], failures: instruments.map((i) => ({ instrumentId: i.slug, reason })) };
  } finally {
    clearTimeout(timer);
  }

  const fetchedAt = new Date().toISOString();
  const quotes: Quote[] = [];
  const failures: QuoteFailure[] = [];
  for (const instrument of instruments) {
    const row = payload[instrument.providerId];
    const price = row?.usd;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
      failures.push({ instrumentId: instrument.slug, reason: "invalid_or_missing_price" });
      continue;
    }
    const observedAt =
      typeof row?.last_updated_at === "number" && Number.isFinite(row.last_updated_at)
        ? new Date(row.last_updated_at * 1000).toISOString()
        : null;
    const rawChange = row?.usd_24h_change;
    const change24h = typeof rawChange === "number" && Number.isFinite(rawChange) ? rawChange : null;
    quotes.push({
      instrumentId: instrument.slug,
      symbol: instrument.symbol,
      provider: instrument.provider,
      price,
      change24h,
      currency: instrument.quoteCurrency,
      unit: instrument.unit,
      source: "coingecko:/simple/price",
      observedAt,
      fetchedAt,
      stale: false,
    });
  }
  return { quotes, failures };
}
