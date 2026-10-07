import type { PaletteKey } from "@/lib/chart-theme";
import { ensureOk } from "@/lib/api-client/error";

export interface AllocationSliceApiDto {
  id: PaletteKey;
  assetId: number;
  /** Translated asset name only. */
  label: string;
  /** Translated generic storage category. */
  location: string;
  percentage: number;
  value: number;
  color: string;
}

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
    id: number;
    indicatorDate: Date;
    usdToToman: number;
    btcToUsd: number;
    gold18ToToman: number;
    notes: string | null;
  } | null;
}

export async function getAnalytics(
  portfolioId: number,
  language: "EN" | "FA" = "EN",
): Promise<AnalyticsApiResponse> {
  const params = new URLSearchParams({ portfolioId: String(portfolioId), lang: language });
  const res = await fetch(`/api/analytics?${params.toString()}`, { cache: "no-store" });
  await ensureOk(res);
  const json = await res.json();
  return json.data;
}
