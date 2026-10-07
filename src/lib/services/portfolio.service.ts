import { calculatePortfolio } from "@/lib/services/portfolio-calculation.service";
import { calculatePerformance } from "@/lib/services/performance-calculation.service";
import type { PortfolioSummaryDto, PortfolioAllocationItem } from "@/lib/dto/portfolio.dto";
import type { PerformanceSummary } from "@/lib/services/performance-calculation.service";
import type { Language } from "@/lib/i18n/assets";

export const portfolioService = {
  async getDashboardSummary(portfolioId: number): Promise<PortfolioSummaryDto> {
    const result = await calculatePortfolio(portfolioId);

    return {
      totalValueUsd: result.totalValueUsd,
      totalValueToman: result.totalValueToman,
      assetCount: result.assetCount,
      isComplete: result.isComplete,
      usdComplete: result.usdComplete,
      tomanComplete: result.tomanComplete,
      hasAssets: result.hasAssets,
      valuationDate: result.valuationDate,
      valuationDatesDiffer: result.valuationDatesDiffer,
      usdToTomanRate: result.usdToTomanRate,
      rateDate: result.rateDate,
      rateMatchesValuationDate: result.rateMatchesValuationDate,
      rateAgeDays: result.rateAgeDays,
    };
  },

  async getAssetAllocation(
    portfolioId: number,
    language: Language = "EN",
  ): Promise<PortfolioAllocationItem[]> {
    const result = await calculatePortfolio(portfolioId, language);
    return result.allocation;
  },

  async getRecentActivity(portfolioId: number, limit = 20, language: Language = "EN") {
    const { transactionRepository } = await import("@/lib/repositories/transaction.repository");
    return transactionRepository.getRecentTransactions(portfolioId, limit, language);
  },

  async getMarketOverview() {
    const { marketRepository } = await import("@/lib/repositories/market.repository");
    return marketRepository.getLatestMarketIndicators();
  },

  async getPerformance(portfolioId: number): Promise<PerformanceSummary> {
    return calculatePerformance(portfolioId);
  },
};
