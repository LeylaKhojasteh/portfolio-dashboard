import { prisma } from "@/lib/prisma";
import type { MarketIndicatorDto } from "@/lib/dto/market.dto";
import { cachedServer } from "@/lib/server-cache";
import { toDateOnly } from "@/lib/date";

export const marketRepository = {
  async getLatestMarketIndicators(): Promise<MarketIndicatorDto | null> {
    return cachedServer("markets:latest", async () => {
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
    }, 15_000);
  },

  /** Recorded USD→Toman rate on or before a valuation date. */
  async getRateOnOrBefore(date: string): Promise<{ rate: number; date: string } | null> {
    return cachedServer(`markets:rate-on:${date}`, async () => {
      const indicator = await prisma.market_indicators.findFirst({
        where: { indicator_date: { lte: new Date(`${date}T00:00:00.000Z`) } },
        orderBy: { indicator_date: "desc" },
      });
      if (!indicator || Number(indicator.usd_to_toman) <= 0) return null;
      return { rate: Number(indicator.usd_to_toman), date: toDateOnly(indicator.indicator_date) };
    }, 30_000);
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

  /**
   * Full dated rate series in chronological order, for historical conversion.
   * Capped at the most recent `limit` rows so the series cannot grow without
   * bound; 5000 daily points covers decades, so old transactions never lose
   * their historical rate merely because the table grew.
   */
  async getAllMarketIndicators(limit = 5000): Promise<MarketIndicatorDto[]> {
    return cachedServer(`markets:all:${limit}`, async () => {
      const indicators = await prisma.market_indicators.findMany({
        orderBy: { indicator_date: "desc" },
        take: limit,
      });

      return indicators.reverse().map((indicator) => ({
        id: indicator.id,
        indicatorDate: indicator.indicator_date,
        usdToToman: Number(indicator.usd_to_toman),
        btcToUsd: Number(indicator.btc_to_usd),
        gold18ToToman: Number(indicator.gold18_to_toman),
        notes: indicator.notes,
      }));
    }, 30_000);
  },
};
