import { ensureOk } from "@/lib/api-client/error";
import { cachedRequest } from "@/lib/api-client/request-cache";
import type { AllocationSliceApiDto } from "@/lib/api-client/allocation";

export interface RecentActivityItem {
  id: number;
  assetDisplayName: string;
  location: string;
  type: "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";
  amount: number | null;
  value: number | null;
  valueCurrency: "USD" | "TOMAN" | null;
  date: string;
}

export interface AnalyticsApiResponse {
  allocation: AllocationSliceApiDto[];
  recentActivity: RecentActivityItem[];
  marketOverview: {
    /** Current USD→Toman rate, or null when unavailable. */
    usdToToman: number | null;
    /** Where the rate came from (e.g. "tabdeal:..." or "recorded:market_indicators"). */
    usdToTomanSource: string;
    /** True when the rate is a cached/recorded figure rather than a fresh fetch. */
    usdToTomanStale: boolean;
    /** Live BTC/USD, or null when the quote is unavailable. */
    btcToUsd: number | null;
    /** Recorded gold indicator (no live provider), or null. */
    gold18ToToman: number | null;
  } | null;
}

export function getAnalytics(
  portfolioId: number,
  language: "EN" | "FA" = "EN",
): Promise<AnalyticsApiResponse> {
  return cachedRequest(`analytics:${portfolioId}:${language}`, async () => {
    const params = new URLSearchParams({ portfolioId: String(portfolioId), lang: language });
    const res = await fetch(`/api/analytics?${params.toString()}`, { cache: "no-store" });
    await ensureOk(res);
    const json = await res.json();
    return json.data as AnalyticsApiResponse;
  });
}
