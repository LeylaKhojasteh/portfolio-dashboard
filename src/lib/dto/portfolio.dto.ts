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
  /** Translated asset name only — never concatenated with the location. */
  displayName: string;
  /** Translated generic storage category (Wallet / Exchange / Broker / Vault / Home). */
  location: string;
  weight: number;
  valueUsd: number;
  nativeValue: number;
  nativeCurrency: Currency;
}
