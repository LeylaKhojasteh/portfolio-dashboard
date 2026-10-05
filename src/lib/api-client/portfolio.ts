export interface PortfolioSummaryApiDto {
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  lastUpdate: Date | null;
}

export async function getPortfolioSummary(): Promise<PortfolioSummaryApiDto> {
  const res = await fetch("/api/portfolio", { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Failed to fetch portfolio summary");
  const json = await res.json();
  return json.data;
}
