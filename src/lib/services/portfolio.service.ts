import { assetRepository } from "@/lib/repositories/asset.repository";
import { marketRepository } from "@/lib/repositories/market.repository";
import { portfolioRepository } from "@/lib/repositories/portfolio.repository";
import { transactionRepository } from "@/lib/repositories/transaction.repository";
import type { PortfolioSummaryDto } from "@/lib/dto/portfolio.dto";

export const portfolioService = {
  async getDashboardSummary(): Promise<PortfolioSummaryDto> {
    const [summary] = await Promise.all([
      portfolioRepository.getPortfolioSummary(),
    ]);

    return summary;
  },

  async getAssetAllocation() {
    const assets = await assetRepository.getAssetsWithLatestHolding();

    return assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      type: asset.type,
      amount: asset.latestHolding?.amount ?? 0,
      recordDate: asset.latestHolding?.recordDate ?? null,
    }));
  },

  async getRecentActivity(limit = 20) {
    return transactionRepository.getRecentTransactions(limit);
  },

  async getMarketOverview() {
    return marketRepository.getLatestMarketIndicators();
  },
};
