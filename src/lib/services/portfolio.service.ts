import { calculatePortfolio } from "@/lib/services/portfolio-calculation.service";
import type { PortfolioSummaryDto, PortfolioAllocationItem } from "@/lib/dto/portfolio.dto";

export const portfolioService = {
  async getDashboardSummary(): Promise<PortfolioSummaryDto> {
    const result = await calculatePortfolio();

    return {
      totalValueUsd: result.totalValueUsd,
      totalValueToman: result.totalValueToman,
      assetCount: result.assetCount,
      lastUpdate: result.lastUpdate,
    };
  },

  async getAssetAllocation(): Promise<PortfolioAllocationItem[]> {
    const result = await calculatePortfolio();
    return result.allocation;
  },

  async getRecentActivity(limit = 20, language: "EN" | "FA" = "EN") {
    const { transactionRepository } = await import("@/lib/repositories/transaction.repository");
    return transactionRepository.getRecentTransactions(limit, language);
  },

  async getMarketOverview() {
    const { marketRepository } = await import("@/lib/repositories/market.repository");
    return marketRepository.getLatestMarketIndicators();
  },
};
