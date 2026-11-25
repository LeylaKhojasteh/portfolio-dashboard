import type { PaletteKey } from "@/lib/chart-theme";
import type { TranslationKey } from "@/locales";

export type Currency = "USD" | "TOMAN";

export type TransactionType = "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";

export type DateRange = "D" | "W" | "1M" | "3M" | "6M" | "1Y";

/** What the performance chart plots on its primary series. */
export type PerformanceMode = "value" | "return" | "drawdown";

export type TrendDirection = "up" | "down" | "flat";

export interface Asset {
  /** Palette key — also the row's accent colour. */
  id: PaletteKey;
  name: string;
  symbol: string;
  /** Share of the total portfolio, in percent. */
  allocation: number;
  /** Holding value expressed in USD. */
  value: number;
  /** Currency the asset is actually quoted in. */
  nativeCurrency: Currency;
  /** Holding value expressed in `nativeCurrency`. */
  nativeValue: number;
  /** Unit price in `nativeCurrency`. */
  price: number;
  /** Units held. */
  quantity: number;
  /** 24h price change, in percent. */
  change24h: number;
  /** Latest 24h price samples, used by the asset sparkline. */
  sparkline: number[];
}

export interface Transaction {
  id: string;
  /** ISO-8601 date string (yyyy-mm-dd). */
  date: string;
  type: TransactionType;
  asset: string;
  symbol: string;
  /** Units moved, always positive — direction comes from `type`. */
  amount: number;
  /** Notional value in USD. */
  value: number;
}

export interface PortfolioPoint {
  /** ISO-8601 date string (yyyy-mm-dd). */
  date: string;
  /** Total portfolio value that day, in USD. */
  portfolioValue: number;
  /** Net external cash moved that day (deposits − withdrawals), in USD. */
  netFlow: number;
  /**
   * Investment-only value, or null when completeness is not provable. Never
   * present recorded value growth as an investment return.
   */
  performanceValue: number | null;
  /** Completeness of this date's valuation. */
  valuationStatus?: "complete" | "unknown" | "partial" | "none";
  isCompleteValuation?: boolean;
  hasUnknownValue?: boolean;
  freshAssetCount?: number;
  trackedAssetCount?: number;
  /** Latest FX rate on or before this date, used to convert THIS point. */
  usdToToman?: number | null;
  rateDate?: string | null;
  /** True when the rate was observed on this exact date. */
  rateMatchesDate?: boolean;
}

export interface AllocationSlice {
  id: PaletteKey;
  assetId: number;
  /** Translated asset name only — never concatenated with the location. */
  label: string;
  /** Translated generic storage category, shown separately from the name. */
  location: string;
  /** Share of the portfolio, in percent. */
  percentage: number;
  /** Notional value in USD. */
  value: number;
  color: string;
}

export type KpiAccent = "neutral" | "positive" | "negative" | "accent";

/** How the KPI trend is qualified — rendered through the locale dictionaries. */
export type KpiTrendLabel =
  | { kind: "vsPreviousRange" }
  | { kind: "vsPreviousMonth" }
  | { kind: "lastDays"; days: number }
  | { kind: "partialCoverage" };

export interface KpiCardData {
  id: string;
  titleKey: TranslationKey;
  /** Short unit suffix rendered next to the value, e.g. `$`, `%`. */
  prefix?: string;
  suffix?: string;
  value: number;
  /** Decimal places for the main value. */
  precision?: number;
  /** Keep the full number with separators instead of a compact `M`/`B` form. */
  fullValue?: boolean;
  /** When set, rendered verbatim instead of the numeric value (e.g. an em dash). */
  displayValue?: string;
  /** Signed percentage change for the selected window, or null when unknown. */
  trend: number | null;
  trendLabel: KpiTrendLabel;
  /** When set, rendered verbatim instead of the trend label (e.g. quote time). */
  note?: string;
  /** Latest samples for the card's sparkline. */
  sparkline: number[];
  accent: KpiAccent;
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface DropdownOption<T extends string> extends SegmentedOption<T> {
  /** Optional secondary line shown under the label in the open menu. */
  hint?: string;
}