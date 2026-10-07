import type { PortfolioPoint } from "@/types";

/** A portfolio point enriched with the derived series the chart and metrics use. */
export interface PerformancePoint extends PortfolioPoint {
  /** Investment return in percent, or null when completeness is not provable. */
  roi: number | null;
  /** Change in `roi` versus the previous point, in percentage points. */
  roiChange: number | null;
  valueChange: number;
  valueVsStart: number;
  /** Drawdown from the running peak, in percent (<= 0), or null when unavailable. */
  drawdown: number | null;
  benchmark?: number;
  benchmarkReturn?: number;
}

/**
 * Builds the derived performance series.
 *
 * `benchmark` is already aligned to the points by DATE (see `series.ts`); a
 * missing benchmark value stays null and is never back-filled with a future
 * price. The investment index is only computed when the data carries a positive
 * investment-only (`performanceValue`) series; otherwise the return is null
 * rather than recorded value growth presented as one.
 */
export function buildPerformanceSeries(
  points: PortfolioPoint[],
  benchmark?: (number | null)[],
): PerformancePoint[] {
  const baseline = points[0]?.portfolioValue ?? 0;
  const benchmarkStart = benchmark?.find((value) => typeof value === "number") ?? null;

  const investmentStart =
    points.find((point) => typeof point.performanceValue === "number" && point.performanceValue > 0)
      ?.performanceValue ?? null;

  let index = 100;
  let previousRoi: number | null = null;
  let peak = 100;

  return points.map((point, i) => {
    const previous = points[i - 1];
    let roi: number | null = null;
    let drawdown: number | null = null;

    if (
      investmentStart !== null &&
      investmentStart > 0 &&
      typeof point.performanceValue === "number" &&
      point.performanceValue > 0
    ) {
      index = (point.performanceValue / investmentStart) * 100;
      peak = Math.max(peak, index);
      roi = index - 100;
      drawdown = peak > 0 ? (index / peak - 1) * 100 : 0;
    }

    const roiChange = roi !== null && previousRoi !== null ? roi - previousRoi : null;
    previousRoi = roi;

    const bench = benchmark?.[i];
    const hasBench = typeof bench === "number" && benchmarkStart !== null && benchmarkStart > 0;
    return {
      ...point,
      roi,
      roiChange,
      valueChange: previous ? point.portfolioValue - previous.portfolioValue : 0,
      valueVsStart: point.portfolioValue - baseline,
      drawdown,
      benchmark: hasBench ? baseline * (bench / benchmarkStart) : undefined,
      benchmarkReturn: hasBench ? (bench / benchmarkStart - 1) * 100 : undefined,
    };
  });
}

export interface PerformanceMetrics {
  /** Investment return over the whole window, in percent. */
  periodReturn: number | null;
  /** Worst peak-to-trough drawdown, in percent (<= 0). */
  maxDrawdown: number | null;
  /** Annualised volatility of returns, in percent. Null when unsupported. */
  volatility: number | null;
  /** Best single-interval return, in percent. Null unless near-daily. */
  bestDay: number | null;
  /** Worst single-interval return, in percent. Null unless near-daily. */
  worstDay: number | null;
}

const NULL_METRICS: PerformanceMetrics = {
  periodReturn: null,
  maxDrawdown: null,
  volatility: null,
  bestDay: null,
  worstDay: null,
};

const DAY_MS = 86_400_000;

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return (b - a) / DAY_MS;
}

/**
 * Metrics from the investment-only series.
 *
 * Requires at least two provably complete valuations; otherwise every metric is
 * null. Annualisation uses the ACTUAL date gaps, and metrics a sparse/irregular
 * record cannot support (volatility, best/worst interval) are null.
 */
export function computePerformanceMetrics(series: PerformancePoint[]): PerformanceMetrics {
  const complete = series.filter((point) => point.isCompleteValuation);
  if (complete.length < 2) return { ...NULL_METRICS };

  const last = complete[complete.length - 1];
  const periodReturn = last.roi ?? null;
  const maxDrawdown = complete.reduce(
    (min, point) => (point.drawdown === null ? min : Math.min(min, point.drawdown)),
    0,
  );

  const observations = complete.filter(
    (point) => typeof point.performanceValue === "number" && point.performanceValue > 0,
  );

  const intervals: { ret: number; days: number }[] = [];
  for (let i = 1; i < observations.length; i += 1) {
    const previous = observations[i - 1];
    const current = observations[i];
    if (previous.performanceValue && current.performanceValue) {
      const days = daysBetween(previous.date, current.date);
      const ret = current.performanceValue / previous.performanceValue - 1;
      if (days > 0 && Number.isFinite(ret)) intervals.push({ ret, days });
    }
  }

  const returns = intervals.map((interval) => interval.ret);
  const logs = intervals.map((interval) => Math.log(1 + interval.ret));
  const logMean = logs.reduce((sum, value) => sum + value, 0) / Math.max(logs.length, 1);
  const logVariance =
    logs.reduce((sum, value) => sum + (value - logMean) ** 2, 0) / Math.max(logs.length - 1, 1);
  const averageGap =
    intervals.reduce((sum, interval) => sum + interval.days, 0) / Math.max(intervals.length, 1);

  const regular = intervals.length >= 3 && averageGap > 0 && averageGap <= 31;
  const nearDaily =
    intervals.length >= 1 && intervals.every((interval) => interval.days >= 1 && interval.days <= 3);

  return {
    periodReturn,
    maxDrawdown,
    volatility: regular ? Math.sqrt(logVariance) * Math.sqrt(365 / averageGap) * 100 : null,
    bestDay: nearDaily && returns.length ? Math.max(...returns) * 100 : null,
    worstDay: nearDaily && returns.length ? Math.min(...returns) * 100 : null,
  };
}

/** Percentage-point effect of the USD/Toman rate move over the window. */
export function computeFxEffect(rates: number[]): number | null {
  const first = rates[0];
  const last = rates[rates.length - 1];
  if (!first || !last) return null;
  return (last / first - 1) * 100;
}