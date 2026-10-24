import { publicOk, serverError } from "@/lib/api/response";
import { fetchBinanceUsdtInstruments, type BinanceInstrument } from "@/lib/quotes/binance";

/**
 * Optional Binance instrument search for the asset form. Server-side, cached for
 * one hour. Returns only TRADING SPOT pairs quoted in USDT. When Binance is not
 * reachable from this network (e.g. HTTP 451) the list is empty and
 * `available: false` — the user can still record a custom asset by value.
 */
const TTL_MS = 3_600_000;
let cached: BinanceInstrument[] | null = null;
let cachedAt = 0;

async function instruments(): Promise<BinanceInstrument[]> {
  if (cached && Date.now() - cachedAt < TTL_MS) return cached;
  const list = await fetchBinanceUsdtInstruments();
  if (list.length > 0) {
    cached = list;
    cachedAt = Date.now();
  }
  return cached ?? [];
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") ?? "").trim().toUpperCase();
    const all = await instruments();
    const matches = (query
      ? all.filter((i) => i.symbol.includes(query) || i.baseAsset.includes(query))
      : all
    )
      .slice()
      .sort((a, b) => a.symbol.localeCompare(b.symbol))
      .slice(0, 20);
    return publicOk({ available: all.length > 0, symbols: matches }, 200, 300);
  } catch {
    return serverError("Failed to fetch instruments");
  }
}
