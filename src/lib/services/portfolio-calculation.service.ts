import { assetRepository } from "@/lib/repositories/asset.repository";
import { marketRepository } from "@/lib/repositories/market.repository";
import type { Currency } from "@/types";

export interface PortfolioAllocationItem {
  assetId: number;
  name: string;
  displayName: string;
  weight: number;
  valueUsd: number;
  nativeValue: number;
  nativeCurrency: Currency;
}

export interface PortfolioCalculationResult {
  totalValueUsd: number;
  totalValueToman: number;
  assetCount: number;
  lastUpdate: Date | null;
  allocation: PortfolioAllocationItem[];
}

const USD_NATIVE_CURRENCIES = new Set(["USD", "EUR", "BTC", "ETH", "TAO", "TON", "SUI", "USDT"]);
const TOMAN_NATIVE_CURRENCIES = new Set(["GOLD", "FULL_COIN", "HALF_COIN", "QUARTER_COIN", "STOCK"]);

function isUsdNative(nativeCurrency: string): boolean {
  return USD_NATIVE_CURRENCIES.has(nativeCurrency.toUpperCase());
}

function isTomanNative(nativeCurrency: string): boolean {
  return TOMAN_NATIVE_CURRENCIES.has(nativeCurrency.toUpperCase());
}

export async function calculatePortfolio(): Promise<PortfolioCalculationResult> {
  const [assetsWithHoldings, latestMarket] = await Promise.all([
    assetRepository.getAssetsWithLatestHolding(),
    marketRepository.getLatestMarketIndicators(),
  ]);

  const usdToToman = latestMarket ? Number(latestMarket.usdToToman) : 0;
  const indicatorDate = latestMarket ? latestMarket.indicatorDate : null;

  const allocation: PortfolioAllocationItem[] = [];
  let totalValueUsd = 0;
  let totalValueToman = 0;

  for (const asset of assetsWithHoldings) {
    const holdingAmount = asset.latestHolding?.amount ?? 0;
    const nativeCurrency = asset.nativeCurrency as Currency;

    let valueUsd = 0;
    let nativeValue = 0;

    if (isUsdNative(nativeCurrency)) {
      valueUsd = holdingAmount;
      nativeValue = holdingAmount;
      if (usdToToman > 0) {
        totalValueToman += holdingAmount * usdToToman;
      }
      totalValueUsd += holdingAmount;
    } else if (isTomanNative(nativeCurrency)) {
      nativeValue = holdingAmount;
      if (usdToToman > 0) {
        valueUsd = holdingAmount / usdToToman;
        totalValueUsd += valueUsd;
      }
      totalValueToman += holdingAmount;
    } else {
      nativeValue = holdingAmount;
      if (usdToToman > 0) {
        valueUsd = holdingAmount / usdToToman;
        totalValueUsd += valueUsd;
        totalValueToman += holdingAmount;
      }
    }

    allocation.push({
      assetId: asset.id,
      name: asset.name,
      displayName: asset.displayName,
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
