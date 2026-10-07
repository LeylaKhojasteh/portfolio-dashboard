import { prisma } from "@/lib/prisma";
import type { MarketIndicatorDto } from "@/lib/dto/market.dto";

export const marketRepository = {
  async getLatestMarketIndicators(): Promise<MarketIndicatorDto | null> {
    const indicator = await prisma.market_indicators.findFirst({
      orderBy: { indicator_date: "desc" },
    });

    if (!indicator) return null;

    return {
      id: indicator.id,
      indicatorDate: indicator.indicator_date,
      usdToToman: Number(indicator.usd_to_toman),
      btcToUsd: Number(indicator.btc_to_usd),
      gold18ToToman: Number(indicator.gold18_to_toman),
      notes: indicator.notes,
    };
  },

  async getMarketIndicatorsHistory(limit = 100): Promise<MarketIndicatorDto[]> {
    const indicators = await prisma.market_indicators.findMany({
      orderBy: { indicator_date: "desc" },
      take: limit,
    });

    return indicators.map((indicator) => ({
      id: indicator.id,
      indicatorDate: indicator.indicator_date,
      usdToToman: Number(indicator.usd_to_toman),
      btcToUsd: Number(indicator.btc_to_usd),
      gold18ToToman: Number(indicator.gold18_to_toman),
      notes: indicator.notes,
    }));
  },

  /** Full dated rate series in chronological order, for historical conversion. */
  async getAllMarketIndicators(): Promise<MarketIndicatorDto[]> {
    const indicators = await prisma.market_indicators.findMany({
      orderBy: { indicator_date: "asc" },
    });

    return indicators.map((indicator) => ({
      id: indicator.id,
      indicatorDate: indicator.indicator_date,
      usdToToman: Number(indicator.usd_to_toman),
      btcToUsd: Number(indicator.btc_to_usd),
      gold18ToToman: Number(indicator.gold18_to_toman),
      notes: indicator.notes,
    }));
  },
};
