export interface MarketIndicatorApiDto {
  id: number;
  indicatorDate: Date;
  usdToToman: number;
  btcToUsd: number;
  gold18ToToman: number;
  notes: string | null;
}

export async function getMarketIndicators(): Promise<MarketIndicatorApiDto | null> {
  const res = await fetch("/api/market", { next: { revalidate: 30 } });
  if (!res.ok) throw new Error("Failed to fetch market indicators");
  const json = await res.json();
  return json.data;
}
