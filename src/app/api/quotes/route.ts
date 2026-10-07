import { publicOk, serverError } from "@/lib/api/response";
import { getQuotes } from "@/lib/quotes/service";

/**
 * Public quote endpoint (shared market data, no user data, no secrets). Server
 * side only, cached ~15s. Example:
 *   /api/quotes?symbols=bitcoin,ethereum&binance=BTCUSDT,SUIUSDT
 * `symbols` are curated CoinGecko slugs; `binance` are canonical Binance USDT
 * spot symbols. Provider and quote currency are explicit per request.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const split = (value: string | null) =>
      (value ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 20);

    const slugs = split(searchParams.get("symbols"));
    const binanceSymbols = split(searchParams.get("binance"));
    if (slugs.length === 0 && binanceSymbols.length === 0) return publicOk({ quotes: [], failures: [] });

    return publicOk(await getQuotes({ slugs, binanceSymbols }));
  } catch {
    return serverError("Failed to fetch quotes");
  }
}
