import { ensureOk } from "@/lib/api-client/error";

export interface PortfolioSummaryApiDto {
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  /** False when some holdings could not be converted (partial totals). */
  isComplete: boolean;
  usdComplete: boolean;
  tomanComplete: boolean;
  hasAssets: boolean;
  valuationDate: string | null;
  valuationDatesDiffer: boolean;
  usdToTomanRate: number | null;
  rateDate: string | null;
  rateMatchesValuationDate: boolean;
  rateAgeDays: number | null;
}

export async function getPortfolioSummary(portfolioId: number): Promise<PortfolioSummaryApiDto> {
  const res = await fetch(`/api/portfolio?portfolioId=${portfolioId}`, { cache: "no-store" });
  await ensureOk(res);
  const json = await res.json();
  return json.data;
}
