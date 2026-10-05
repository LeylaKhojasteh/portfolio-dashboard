export interface PerformanceApiResponse {
  portfolio: { date: string; value: number; netFlow: number }[];
  btc: number[];
  rates: number[];
  kpiCards: {
    portfolioValueUsd: number;
    portfolioValueToman: number;
    monthlyGrowth: number | null;
    monthlyPnl: number | null;
    usdTomanRate: number;
    bitcoinPrice: number;
  };
}

export async function getPerformance() {
  const res = await fetch("/api/performance", { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Failed to fetch performance data");
  const json = await res.json();
  return json.data as PerformanceApiResponse;
}
