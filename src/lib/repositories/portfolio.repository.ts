import { prisma } from "@/lib/prisma";
import type { PortfolioSummaryDto } from "@/lib/dto/portfolio.dto";

export const portfolioRepository = {
  async getPortfolioSummary(): Promise<PortfolioSummaryDto> {
    const [
      assetCount,
      latestHolding,
    ] = await Promise.all([
      prisma.assets.count(),
      prisma.asset_holdings.findFirst({
        orderBy: { record_date: "desc" },
        select: { record_date: true },
      }),
    ]);

    return {
      totalValue: 0,
      currency: "USD",
      assetCount,
      latestHoldingDate: latestHolding?.record_date ?? null,
    };
  },
};
