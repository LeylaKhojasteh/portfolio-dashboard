import type { PaletteKey } from "@/lib/chart-theme";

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
  amount: number;
  value: number;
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

export async function getAnalytics(language: "EN" | "FA" = "EN"): Promise<AnalyticsApiResponse> {
  const res = await fetch(`/api/analytics?lang=${language}`, { next: { revalidate: 30 } });
  if (!res.ok) throw new Error("Failed to fetch analytics data");
  const json = await res.json();
  return json.data;
}
