import { assetRepository } from "@/lib/repositories/asset.repository";
import { marketRepository } from "@/lib/repositories/market.repository";
import { translateLocation, type Language } from "@/lib/i18n/locations";
import type { PortfolioAllocationItem } from "@/lib/dto/portfolio.dto";
import type { Currency } from "@/types";

export type { PortfolioAllocationItem };

export interface PortfolioCalculationResult {
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  lastUpdate: Date | null;
  allocation: PortfolioAllocationItem[];
}

/** The DB stores native_currency as "USD" or "TOMAN". */
function isUsdNative(nativeCurrency: string): boolean {
  return nativeCurrency.toUpperCase() === "USD";
}

export async function calculatePortfolio(language: Language = "EN"): Promise<PortfolioCalculationResult> {
  const [assetsWithHoldings, latestMarket] = await Promise.all([
    assetRepository.getAssetsWithLatestHolding(language),
    marketRepository.getLatestMarketIndicators(),
  ]);

  const usdToToman = latestMarket ? latestMarket.usdToToman : 0;
  const indicatorDate = latestMarket ? latestMarket.indicatorDate : null;

  const allocation: PortfolioAllocationItem[] = [];
  let totalValueUsd = 0;
  let totalValueToman = 0;

  for (const asset of assetsWithHoldings) {
    const holdingAmount = asset.latestHolding?.amount ?? 0;
    const nativeCurrency = asset.nativeCurrency as Currency;

    let valueUsd = 0;
    const nativeValue = holdingAmount;

    if (isUsdNative(nativeCurrency)) {
      valueUsd = holdingAmount;
      totalValueUsd += holdingAmount;
      if (usdToToman > 0) {
        totalValueToman += holdingAmount * usdToToman;
      }
    } else if (usdToToman > 0) {
      valueUsd = holdingAmount / usdToToman;
      totalValueUsd += valueUsd;
      totalValueToman += holdingAmount;
    } else {
      totalValueToman += holdingAmount;
    }

    allocation.push({
      assetId: asset.id,
      name: asset.name,
      displayName: asset.displayName,
      location: translateLocation(asset.location, language),
      weight: 0,
      valueUsd,
      nativeValue,
      nativeCurrency,
    });
  }

  const totalForWeight = totalValueUsd > 0 ? totalValueUsd : 1;
  for (const item of allocation) {
    item.weight = (item.valueUsd / totalForWeight) * 100;
  }

  return {
    totalValueUsd,
    totalValueToman,
    assetCount: assetsWithHoldings.length,
    lastUpdate: indicatorDate,
    allocation,
  };
}
