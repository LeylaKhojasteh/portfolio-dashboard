import { marketRepository } from "@/lib/repositories/market.repository";
import { transactionRepository } from "@/lib/repositories/transaction.repository";
import { holdingsRepository } from "@/lib/repositories/holdings.repository";
import { toDateOnly } from "@/lib/date";
import { buildFxSeries, latestRate, rateForDate } from "@/lib/fx";
import { isUsdtAssetName } from "@/lib/usdt";
import {
  buildPerformanceValues,
  buildValuationDays,
  computeDailyFlows,
  summarizePerformance,
  type PerformanceSeriesPoint,
  type PerformanceSummaryValues,
} from "@/lib/performance-core";

export type {
  DailyExternalFlow,
  HoldingSnapshot,
  PerformanceSeriesPoint,
  TransactionFlowInput,
  ValuedDay,
} from "@/lib/performance-core";
export { buildPerformanceValues, buildValuationDays, computeDailyFlows, summarizePerformance };

export interface PerformanceSummary extends PerformanceSummaryValues {
  points: PerformanceSeriesPoint[];
  /** Legs with an untagged (`null`) or non-zero-fee-of-unknown-currency fee. */
  unknownFeeCount: number;
  /** Cash legs that needed a rate unavailable on their date. */
  unknownRateCount: number;
  /** Dates whose external-flow status could not be determined. */
  unknownFlowDates: string[];
  latestRate: number | null;
  latestRateDate: string | null;
  /** Latest HOLDING valuation date (never a transaction or rate date). */
  valuationDate: string | null;
  /**
   * True when the latest rate was observed on the latest valuation date.
   * This is NOT the same as the rate being fresh today.
   */
  rateMatchesValuationDate: boolean;
}

/**
 * Performance engine. Holdings define valuation dates; market indicators define
 * dated FX; transactions define external flows. Each historical date is valued
 * with the latest rate on or before it, so a past valuation never borrows a
 * future rate. Metrics the data cannot support are null with a reason.
 */
export async function calculatePerformance(portfolioId: number): Promise<PerformanceSummary> {
  const [holdings, txs, markets] = await Promise.all([
    holdingsRepository.getAllHoldings(portfolioId),
    transactionRepository.getAllTransactions(portfolioId),
    marketRepository.getAllMarketIndicators(),
  ]);

  const fx = buildFxSeries(
    markets.map((market) => ({
      date: toDateOnly(market.indicatorDate),
      usdToToman: market.usdToToman,
    })),
  );
  const rateFor = (date: string): number | null => {
    const dated = rateForDate(fx, date);
    return dated ? dated.rate : null;
  };

  const flowInput = txs.map((tx) => ({
    transactionType: tx.transactionType,
    quantity: tx.quantity,
    pricePerUnit: tx.pricePerUnit,
    fee: tx.fee,
    transactionDate: tx.transactionDate,
    groupId: tx.groupId,
    nativeCurrency: tx.nativeCurrency,
    priceCurrency: tx.priceCurrency,
    isExternal: tx.isExternal,
    quantityKind: tx.quantityKind,
    monetaryAmount: tx.monetaryAmount,
    isUsdt: isUsdtAssetName(tx.assetName),
  }));

  const { flows, unknownFeeCount, unknownRateCount, unknownFlowDates } = computeDailyFlows(
    flowInput,
    rateFor,
  );

  const days = buildValuationDays(
    holdings.map((holding) => ({
      assetId: holding.assetId,
      date: holding.recordDate,
      nativeValue: holding.amount,
      nativeCurrency: holding.nativeCurrency,
    })),
    fx,
    flows.map((flow) => flow.date),
  );

  const points = buildPerformanceValues(days, flows);
  const summary = summarizePerformance(points, unknownFlowDates);
  const latest = latestRate(fx);
  // Valuation date is the newest HOLDING date, independent of completeness.
  const valuationDate = holdings.reduce<string | null>(
    (max, holding) => (max === null || holding.recordDate > max ? holding.recordDate : max),
    null,
  );

  return {
    points,
    ...summary,
    unknownFeeCount,
    unknownRateCount,
    unknownFlowDates,
    latestRate: latest ? latest.rate : null,
    latestRateDate: latest ? latest.rateDate : null,
    valuationDate,
    rateMatchesValuationDate: latest !== null && valuationDate !== null && latest.rateDate === valuationDate,
  };
}
