import { ASSET_PALETTE, toPaletteKey } from "@/lib/chart-theme";
import type { Language } from "@/lib/i18n/assets";
import { portfolioService } from "@/lib/services/portfolio.service";
import { calculatePortfolio } from "@/lib/services/portfolio-calculation.service";
import type { PortfolioAllocationItem } from "@/lib/dto/portfolio.dto";

/** One plotted allocation slice, shared by the dashboard cards and /api/analytics. */
export interface AllocationSlice {
  id: string;
  assetId: number;
  /** Translated asset name only. */
  label: string;
  location: string;
  percentage: number;
  value: number;
  color: string;
}

/**
 * Percentages come straight from the shared valuation, so the donut, the bars
 * and the assets table can never disagree on the basis. Assets whose value is
 * unknown are omitted rather than plotted as a fabricated zero.
 */
function toSlices(allocation: PortfolioAllocationItem[]): AllocationSlice[] {
  return allocation
    .filter((item) => item.valueUsd !== null && item.weight !== null)
    .map((item) => {
      const paletteKey = toPaletteKey(item.name);
      return {
        id: paletteKey,
        assetId: item.assetId,
        label: item.displayName,
        location: item.location,
        percentage: item.weight as number,
        value: item.valueUsd as number,
        color: ASSET_PALETTE[paletteKey] ?? "#8c8474",
      };
    });
}

export async function getAllocationSlices(
  portfolioId: number,
  language: Language = "EN",
): Promise<AllocationSlice[]> {
  const allocation = await portfolioService.getAssetAllocation(portfolioId, language);
  return toSlices(allocation);
}

/** Allocation valued with the recorded FX rate on the latest valuation date. */
export async function getAllocationSnapshot(
  portfolioId: number,
  language: Language = "EN",
): Promise<{ slices: AllocationSlice[]; valuationDate: string | null; usdToTomanRate: number | null }> {
  const result = await calculatePortfolio(portfolioId, language, "valuation");
  return {
    slices: toSlices(result.allocation),
    valuationDate: result.valuationDate,
    usdToTomanRate: result.usdToTomanRate,
  };
}
