import type { Currency } from "@/types";

/**
 * Pure valuation primitives shared by every server surface (portfolio summary,
 * assets, analytics). No Prisma, no translation and no chart colours enter this
 * module: callers pass already-loaded numbers in and receive numbers out.
 *
 * Data contract (see docs/data-contract.md): `asset_holdings.amount` is a
 * recorded MONETARY VALUE in the holding's `native_currency`. It is never a
 * unit count, so it is never multiplied by a price here. Unknown stays null and
 * is never coerced to 0 or assumed to be USD.
 */

/** Canonical, always-convertible currencies. */
export const USD: Currency = "USD";
export const TOMAN: Currency = "TOMAN";

/**
 * Normalises the DB `native_currency` text. `IRR` (Rial) is deliberately NOT
 * treated as Toman — its factor is 10x different — so it is unknown until Rial
 * conversion is explicitly supported. Returns null for anything unrecognised.
 */
export function normalizeCurrency(raw: string | null | undefined): Currency | null {
  if (!raw) return null;
  const value = raw.trim().toUpperCase();
  if (value === "USD") return USD;
  if (value === "TOMAN" || value === "TMN" || value === "IRT") return TOMAN;
  return null;
}

/** A recorded monetary holding, as loaded from the database. */
export interface RecordedHolding {
  assetId: number;
  /** Money in `nativeCurrency`, or null when the asset has no holding. */
  nativeValue: number | null;
  nativeCurrency: string | null;
}

/** A holding after conversion into both display currencies. */
export interface ValuedHolding {
  assetId: number;
  /** Money in the holding's native currency, or null when missing/invalid. */
  nativeValue: number | null;
  /** Raw `native_currency` text from the database, or null. */
  nativeCurrencyRaw: string | null;
  nativeCurrency: Currency | null;
  /** True when there is no holding (or it has no usable value) for this asset. */
  missing: boolean;
  /** Value in USD, or null when the conversion rate/currency is unknown. */
  valueUsd: number | null;
  /** Value in Toman, or null when the conversion rate/currency is unknown. */
  valueToman: number | null;
  /** Share of the convertible USD total, or null when this value is unknown. */
  weight: number | null;
}

export interface AllocationResult {
  holdings: ValuedHolding[];
  /** Sum of the convertible holdings in USD (partial unless `usdComplete`). */
  totalValueUsd: number;
  totalValueToman: number;
  /** False when some holding could not be converted to USD. */
  usdComplete: boolean;
  /** False when some holding could not be converted to Toman. */
  tomanComplete: boolean;
  /** True only when every holding converted in both currencies. */
  isComplete: boolean;
  /** True when at least one asset is tracked (even if no value is convertible). */
  hasAssets: boolean;
  /** Holdings whose value could not be converted (missing rate/currency/holding). */
  unconvertedAssetIds: number[];
}

function finiteOrNull(value: number | null): number | null {
  return value !== null && Number.isFinite(value) ? value : null;
}

/**
 * Converts a recorded monetary value into USD. A missing (non-positive) rate
 * yields null for Toman holdings — it is never coerced to 0 or 1.
 */
export function toUsdValue(
  nativeValue: number | null,
  currency: Currency | null,
  usdToToman: number,
): number | null {
  const value = finiteOrNull(nativeValue);
  if (value === null || currency === null) return null;
  if (currency === USD) return value;
  return usdToToman > 0 ? value / usdToToman : null;
}

/** Converts a recorded monetary value into Toman; null when the rate is missing. */
export function toTomanValue(
  nativeValue: number | null,
  currency: Currency | null,
  usdToToman: number,
): number | null {
  const value = finiteOrNull(nativeValue);
  if (value === null || currency === null) return null;
  if (currency === TOMAN) return value;
  return usdToToman > 0 ? value * usdToToman : null;
}

/**
 * Single source of truth for portfolio valuation and allocation weights.
 * Totals and percentages are derived here so the summary card, the assets table
 * and the analytics donut can never disagree. A missing holding is `missing`,
 * not zero, and never participates in the totals.
 */
export function computeAllocation(
  holdings: RecordedHolding[],
  usdToToman: number,
): AllocationResult {
  const valued: ValuedHolding[] = holdings.map((holding) => {
    const currency = normalizeCurrency(holding.nativeCurrency);
    const nativeValue = finiteOrNull(holding.nativeValue);
    return {
      assetId: holding.assetId,
      nativeValue,
      nativeCurrencyRaw: holding.nativeCurrency,
      nativeCurrency: currency,
      missing: nativeValue === null,
      valueUsd: toUsdValue(nativeValue, currency, usdToToman),
      valueToman: toTomanValue(nativeValue, currency, usdToToman),
      weight: null,
    };
  });

  let totalValueUsd = 0;
  let totalValueToman = 0;
  let usdComplete = true;
  let tomanComplete = true;
  const unconvertedAssetIds: number[] = [];

  for (const item of valued) {
    if (item.valueUsd === null || item.valueToman === null) {
      unconvertedAssetIds.push(item.assetId);
    }
    if (item.valueUsd === null) usdComplete = false;
    else totalValueUsd += item.valueUsd;
    if (item.valueToman === null) tomanComplete = false;
    else totalValueToman += item.valueToman;
  }

  for (const item of valued) {
    // Percentage of the KNOWN (convertible) USD subtotal; null when unknown.
    item.weight =
      item.valueUsd !== null && totalValueUsd > 0 ? (item.valueUsd / totalValueUsd) * 100 : null;
  }

  return {
    holdings: valued,
    totalValueUsd,
    totalValueToman,
    usdComplete,
    tomanComplete,
    isComplete: usdComplete && tomanComplete,
    hasAssets: holdings.length > 0,
    unconvertedAssetIds,
  };
}
