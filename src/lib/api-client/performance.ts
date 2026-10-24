import { ensureOk } from "@/lib/api-client/error";
import { cachedRequest } from "@/lib/api-client/request-cache";

export interface PerformanceApiResponse {
  portfolio: {
    date: string;
    portfolioValue: number;
    netFlow: number;
    performanceValue: number | null;
    valuationStatus: "complete" | "unknown" | "partial" | "none";
    isCompleteValuation: boolean;
    hasUnknownValue: boolean;
    freshAssetCount: number;
    trackedAssetCount: number;
    usdToToman: number | null;
    rateDate: string | null;
    rateMatchesDate: boolean;
  }[];
  btc: number[];
  btcDates: string[];
  rates: number[];
  rateDates: string[];
  kpiCards: {
    portfolioValueUsd: number | null;
    portfolioValueToman: number | null;
    /** Per-currency coverage of the current total. */
    usdComplete: boolean;
    tomanComplete: boolean;
    hasAssets: boolean;
    monthlyGrowth: number | null;
    monthlyPnl: number | null;
    usdTomanRate: number | null;
    rateDate: string | null;
    rateMatchesValuationDate: boolean;
    rateAgeDays: number | null;
    bitcoinPrice: number | null;
  };
  valuationDate: string | null;
  reasons: Partial<Record<"periodReturn" | "monthlyGrowth" | "monthlyPnl", string>>;
  unknownFeeCount: number;
  unknownRateCount: number;
  unknownFlowDates: string[];
}

export function getPerformance(portfolioId: number) {
  return cachedRequest(`performance:${portfolioId}`, async () => {
    const res = await fetch(`/api/performance?portfolioId=${portfolioId}`, { cache: "no-store" });
    await ensureOk(res);
    const json = await res.json();
    return json.data as PerformanceApiResponse;
  });
}
