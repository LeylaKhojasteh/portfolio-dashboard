import type { PaletteKey } from "@/lib/chart-theme";

export interface AllocationSliceApiDto {
  id: PaletteKey;
  assetId: number;
  label: string;
  displayName: string;
  percentage: number;
  value: number;
  color: string;
}

export interface AnalyticsApiResponse {
  allocation: AllocationSliceApiDto[];
  recentActivity: {
    id: number;
    asset: string;
    symbol: string;
    type: "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";
    amount: number;
    value: number;
    date: string;
  }[];
  marketOverview: {
    id: number;
    indicatorDate: Date;
    usdToToman: number;
    btcToUsd: number;
    gold18ToToman: number;
    notes: string | null;
  } | null;
}

export async function getAnalytics(): Promise<AnalyticsApiResponse> {
  const res = await fetch("/api/analytics", { next: { revalidate: 30 } });
  if (!res.ok) throw new Error("Failed to fetch analytics data");
  const json = await res.json();
  return json.data;
}
