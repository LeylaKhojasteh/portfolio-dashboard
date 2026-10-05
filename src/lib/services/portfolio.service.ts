import { calculatePortfolio } from "@/lib/services/portfolio-calculation.service";
import type { PortfolioSummaryDto, PortfolioAllocationItem } from "@/lib/dto/portfolio.dto";
import type { Language } from "@/lib/i18n/assets";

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

  async getAssetAllocation(language: Language = "EN"): Promise<PortfolioAllocationItem[]> {
    const result = await calculatePortfolio(language);
    return result.allocation;
  },

  async getRecentActivity(limit = 20, language: Language = "EN") {
    const { transactionRepository } = await import("@/lib/repositories/transaction.repository");
    return transactionRepository.getRecentTransactions(limit, language);
  },

  async getMarketOverview() {
    const { marketRepository } = await import("@/lib/repositories/market.repository");
    return marketRepository.getLatestMarketIndicators();
  },
};
