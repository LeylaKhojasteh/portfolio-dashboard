import { publicOk, serverError } from "@/lib/api/response";
import { getCurrentUsdTomanRate } from "@/lib/fx/service";

/**
 * Current USD→Toman rate (Tabdeal USDTIRT). Public shared market data, server
 * side, ~15s cache. Per the owner-approved convention 1 USDT = 1 USD, this rate
 * is Toman per USD (IRT treated as Toman, 1:1).
 */
export async function GET() {
  try {
    return publicOk(await getCurrentUsdTomanRate());
  } catch {
    return serverError("Failed to fetch current rate");
  }
}
