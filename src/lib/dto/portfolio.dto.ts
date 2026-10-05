import type { Currency } from "@/types";

export interface PortfolioSummaryDto {
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  lastUpdate: Date | null;
}

export interface PortfolioAllocationItem {
  assetId: number;
  name: string;
  displayName: string;
  weight: number;
  valueUsd: number;
  nativeValue: number;
  nativeCurrency: Currency;
}
