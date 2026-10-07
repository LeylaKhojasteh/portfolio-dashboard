import type { Currency } from "@/types";

export interface PortfolioSummaryDto {
  /** Partial total when the matching `*Complete` flag is false. */
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  /** False when some holding could not be converted (missing rate/currency). */
  isComplete: boolean;
  /** Per-currency coverage: which totals are complete. */
  usdComplete: boolean;
  tomanComplete: boolean;
  /** True when at least one asset is tracked. */
  hasAssets: boolean;
  /** Latest date among the assets' OWN latest holdings; never a transaction/rate date. */
  valuationDate: string | null;
  /** True when those latest holdings are not all on the same date. */
  valuationDatesDiffer: boolean;
  /** Latest observed USD→Toman rate, or null when none is available. */
  usdToTomanRate: number | null;
  /** Date the rate was observed (may differ from the valuation date). */
  rateDate: string | null;
  /** True when the rate was observed on the latest valuation date (day match). */
  rateMatchesValuationDate: boolean;
  /** Whole days between the rate date and today — freshness for display, not the day match. */
  rateAgeDays: number | null;
}

export interface PortfolioAllocationItem {
  assetId: number;
  name: string;
  /** Translated asset name only — never concatenated with the location. */
  displayName: string;
  /** Translated generic storage category (Wallet / Exchange / Broker / Vault / Home). */
  location: string;
  /** Share of the convertible USD subtotal, or null when this value is unknown. */
  weight: number | null;
  /** Value in USD, or null when unknown. Never coerced to 0. */
  valueUsd: number | null;
  /** Recorded monetary value in native currency, or null when missing. */
  nativeValue: number | null;
  /** Unknown currency is null, never assumed USD. */
  nativeCurrency: Currency | null;
  /** True when the asset has no holding (or no usable value). */
  missing: boolean;
}
