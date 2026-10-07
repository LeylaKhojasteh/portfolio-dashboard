import { getCurrentUsdTomanRate } from "./service.ts";
import { marketRepository } from "@/lib/repositories/market.repository";
import { toDateOnly } from "@/lib/date";

/**
 * One shared CURRENT USD→Toman snapshot for every current valuation consumer.
 *
 * The live Tabdeal USDTIRT rate wins (Tabdeal IRT is Toman per the owner; 1 USDT
 * = 1 USD per policy, 1:1). When the live provider is unavailable, the latest
 * RECORDED market_indicators rate is used and flagged stale with its real date.
 * Returning rate 0 means no current rate at all (conversions become unknown).
 */
export interface CurrentRateSnapshot {
  rate: number;
  source: string;
  rateDate: string | null;
  stale: boolean;
  available: boolean;
}

export async function resolveCurrentRate(): Promise<CurrentRateSnapshot> {
  const fx = await getCurrentUsdTomanRate();
  if (fx.available && fx.rate) {
    return {
      rate: fx.rate,
      source: fx.source ?? "tabdeal",
      rateDate: fx.observedAt ? fx.observedAt.slice(0, 10) : null,
      stale: fx.stale,
      available: true,
    };
  }

  const recorded = await marketRepository.getLatestMarketIndicators();
  if (recorded && recorded.usdToToman > 0) {
    return {
      rate: recorded.usdToToman,
      source: "recorded:market_indicators",
      rateDate: toDateOnly(recorded.indicatorDate),
      stale: true,
      available: true,
    };
  }

  return { rate: 0, source: "none", rateDate: null, stale: true, available: false };
}
