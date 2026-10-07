/**
 * Explicit, minimal instrument mapping. Instruments are identified by a STABLE
 * slug and a curated provider id — never guessed from a display name. Only
 * instruments present here are supported; anything else stays unsupported.
 */
export interface QuoteInstrument {
  slug: string;
  provider: "coingecko";
  /** Stable provider instrument id (e.g. CoinGecko id). */
  providerId: string;
  symbol: string;
  /** Currency the quote is denominated in. */
  quoteCurrency: "USD";
  /** What one price refers to. */
  unit: string;
}

export const QUOTE_INSTRUMENTS: Record<string, QuoteInstrument> = {
  bitcoin: { slug: "bitcoin", provider: "coingecko", providerId: "bitcoin", symbol: "BTC", quoteCurrency: "USD", unit: "1 BTC" },
  ethereum: { slug: "ethereum", provider: "coingecko", providerId: "ethereum", symbol: "ETH", quoteCurrency: "USD", unit: "1 ETH" },
  tether: { slug: "tether", provider: "coingecko", providerId: "tether", symbol: "USDT", quoteCurrency: "USD", unit: "1 USDT" },
  sui: { slug: "sui", provider: "coingecko", providerId: "sui", symbol: "SUI", quoteCurrency: "USD", unit: "1 SUI" },
  toncoin: { slug: "toncoin", provider: "coingecko", providerId: "the-open-network", symbol: "TON", quoteCurrency: "USD", unit: "1 TON" },
  bittensor: { slug: "bittensor", provider: "coingecko", providerId: "bittensor", symbol: "TAO", quoteCurrency: "USD", unit: "1 TAO" },
};

export function resolveInstrument(slug: string): QuoteInstrument | null {
  return QUOTE_INSTRUMENTS[slug.trim().toLowerCase()] ?? null;
}

export function listInstruments(): QuoteInstrument[] {
  return Object.values(QUOTE_INSTRUMENTS);
}

/**
 * Explicit, curated asset-name → instrument-slug mapping. Only exact, known
 * names are mapped; anything else is unsupported (never given another asset's
 * price). This is maintained by hand, not inferred.
 */
const ASSET_NAME_TO_SLUG: Record<string, string> = {
  btc: "bitcoin",
  "بیت کوین": "bitcoin",
  eth: "ethereum",
  usdt: "tether",
  تتر: "tether",
  sui: "sui",
  ton: "toncoin",
  tao: "bittensor",
};

export function slugForAssetName(name: string): string | null {
  const key = name.trim().toLowerCase();
  return ASSET_NAME_TO_SLUG[key] ?? null;
}
