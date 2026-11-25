import { assetRepository } from "@/lib/repositories/asset.repository";
import { translateLocation, type Language } from "@/lib/i18n/locations";
import { computeAllocation } from "@/lib/valuation";
import { toDateOnly } from "@/lib/date";
import { rateAgeDays } from "@/lib/fx";
import { resolveCurrentRate } from "@/lib/fx/current";
import { marketRepository } from "@/lib/repositories/market.repository";
import type { PortfolioAllocationItem } from "@/lib/dto/portfolio.dto";

export type { PortfolioAllocationItem };

export interface PortfolioCalculationResult {
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  allocation: PortfolioAllocationItem[];
  /** False when some holdings could not be converted (partial totals). */
  isComplete: boolean;
  usdComplete: boolean;
  tomanComplete: boolean;
  hasAssets: boolean;
  /** Latest date among the assets' OWN latest holdings; null when none. */
  valuationDate: string | null;
  /** True when those latest holdings are not all on the same date. */
  valuationDatesDiffer: boolean;
  usdToTomanRate: number | null;
  rateDate: string | null;
  /** True when the rate was observed on the latest valuation date (day match). */
  rateMatchesValuationDate: boolean;
  /** Whole days between the rate date and today — freshness for display. */
  rateAgeDays: number | null;
}

/**
 * Portfolio valuation + allocation. All conversion and weighting is delegated
 * to the shared `valuation` module so the summary, the assets table and the
 * analytics donut read from one implementation.
 */
export async function calculatePortfolio(
  portfolioId: number,
  language: Language = "EN",
  basis: "current" | "valuation" = "current",
): Promise<PortfolioCalculationResult> {
  const assetsWithHoldings = await assetRepository.getAssetsWithLatestHolding(portfolioId, language);

  // Valuation date comes from each asset's OWN latest holding — not from the
  // min/max history (an old record must not make the latest dates look split),
  // and never from transaction or market-rate dates.
  const latestDates = assetsWithHoldings
    .map((asset) => (asset.latestHolding ? toDateOnly(asset.latestHolding.recordDate) : null))
    .filter((date): date is string => date !== null);
  const valuationDate = latestDates.length ? latestDates.reduce((a, b) => (a > b ? a : b)) : null;
  const earliestLatest = latestDates.length ? latestDates.reduce((a, b) => (a < b ? a : b)) : null;

  let rateSnapshot = await resolveCurrentRate();
  if (basis === "valuation" && valuationDate) {
    const recorded = await marketRepository.getRateOnOrBefore(valuationDate);
    if (recorded) {
      rateSnapshot = {
        rate: recorded.rate,
        source: "recorded:market_indicators@valuation",
        rateDate: recorded.date,
        stale: false,
        available: true,
      };
    }
  }

  // ONE FX snapshot converts every recorded native value, then totals and
  // allocation derive from those converted values (no double conversion).
  const usdToToman = rateSnapshot.available ? rateSnapshot.rate : 0;
  const rateDate = rateSnapshot.rateDate;

  const result = computeAllocation(
    assetsWithHoldings.map((asset) => ({
      assetId: asset.id,
      // A missing holding is null (unknown), never a fabricated 0.
      nativeValue: asset.latestHolding ? asset.latestHolding.amount : null,
      nativeCurrency: asset.nativeCurrency,
    })),
    usdToToman,
  );

  const byId = new Map(assetsWithHoldings.map((asset) => [asset.id, asset]));
  const allocation: PortfolioAllocationItem[] = result.holdings.map((holding) => {
    const asset = byId.get(holding.assetId);
    return {
      assetId: holding.assetId,
      name: asset?.name ?? `Asset #${holding.assetId}`,
      displayName: asset?.displayName ?? asset?.name ?? `Asset #${holding.assetId}`,
      location: translateLocation(asset?.location ?? "", language),
      weight: holding.weight,
      valueUsd: holding.valueUsd,
      nativeValue: holding.nativeValue,
      nativeCurrency: holding.nativeCurrency,
      missing: holding.missing,
    };
  });

  return {
    totalValueUsd: result.totalValueUsd,
    totalValueToman: result.totalValueToman,
    assetCount: assetsWithHoldings.length,
    allocation,
    isComplete: result.isComplete,
    usdComplete: result.usdComplete,
    tomanComplete: result.tomanComplete,
    hasAssets: result.hasAssets,
    valuationDate,
    valuationDatesDiffer: earliestLatest !== null && earliestLatest !== valuationDate,
    usdToTomanRate: rateSnapshot.available ? rateSnapshot.rate : null,
    rateDate,
    rateMatchesValuationDate: rateDate !== null && valuationDate !== null && rateDate === valuationDate,
    rateAgeDays: rateDate !== null ? rateAgeDays(rateDate, toDateOnly(new Date())) : null,
  };
}
