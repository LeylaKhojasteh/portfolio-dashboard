import { marketRepository } from "@/lib/repositories/market.repository";
import { portfolioService } from "@/lib/services/portfolio.service";
import { ok } from "@/lib/api/response";
import { withPortfolio } from "@/lib/api/guard";
import { toDateOnly } from "@/lib/date";
import { buildFxSeries, latestRate } from "@/lib/fx";
import { cachedServer } from "@/lib/server-cache";

/** A partial total that covers nothing convertible is unknown, not a valid zero. */
function currentTotal(hasAssets: boolean, complete: boolean, total: number): number | null {
  if (!hasAssets) return 0;
  if (complete) return total;
  return total > 0 ? total : null;
}

async function buildPerformance(portfolioId: number) {
    const [markets, performance, summary] = await Promise.all([
      marketRepository.getAllMarketIndicators(),
      portfolioService.getPerformance(portfolioId),
      portfolioService.getDashboardSummary(portfolioId),
    ]);

    const dated = markets.map((market) => ({
      date: toDateOnly(market.indicatorDate),
      usdToToman: market.usdToToman,
      btcToUsd: market.btcToUsd,
    }));
    const fx = buildFxSeries(dated.map(({ date, usdToToman }) => ({ date, usdToToman })));
    const latest = latestRate(fx);

    return {
      portfolio: performance.points,
      btc: dated.map((market) => market.btcToUsd),
      btcDates: dated.map((market) => market.date),
      rates: dated.map((market) => market.usdToToman),
      rateDates: dated.map((market) => market.date),
      kpiCards: {
        // Current value comes from the shared summary/assets valuation, not from
        // the last historical point of the performance series.
        portfolioValueUsd: currentTotal(summary.hasAssets, summary.usdComplete, summary.totalValueUsd),
        portfolioValueToman: currentTotal(summary.hasAssets, summary.tomanComplete, summary.totalValueToman),
        usdComplete: summary.usdComplete,
        tomanComplete: summary.tomanComplete,
        hasAssets: summary.hasAssets,
        monthlyGrowth: performance.monthlyGrowthPct,
        monthlyPnl: performance.monthlyPnlUsd,
        usdTomanRate: summary.usdToTomanRate,
        rateDate: summary.rateDate,
        rateMatchesValuationDate: summary.rateMatchesValuationDate,
        rateAgeDays: summary.rateAgeDays,
        bitcoinPrice: latest ? dated[dated.length - 1].btcToUsd : null,
      },
      valuationDate: summary.valuationDate,
      reasons: performance.reasons,
      unknownFeeCount: performance.unknownFeeCount,
      unknownRateCount: performance.unknownRateCount,
      unknownFlowDates: performance.unknownFlowDates,
    };
}

export async function GET(request: Request) {
  return withPortfolio(request, async ({ portfolioId }) => {
    const data = await cachedServer(`performance:${portfolioId}`, () =>
      buildPerformance(portfolioId),
    );
    return ok(data);
  });
}
