export interface PortfolioSummaryDto {
  totalValue: number;
  currency: string;
  assetCount: number;
  latestHoldingDate: Date | null;
}
