import { rateForDate, type FxPoint } from "./fx.ts";
import { USDT_USD_PARITY } from "./usdt.ts";

/**
 * Pure performance engine primitives — no Prisma, no HTTP, no ambient clock.
 *
 * Valuation dates come ONLY from holding records. Transaction dates never
 * create a valuation. Completeness is a separate, stricter question than
 * "most assets are fresh": it requires every tracked asset to have a valid
 * value and the needed rates, and even then historical membership is not
 * provable from holdings alone, so completeness stays "unknown".
 */

/**
 * Owner-approved completeness rule: a date is a COMPLETE portfolio valuation
 * when every asset PRESENT by that date (has a holding on or before it) was
 * freshly valued on it, and all values converted. Assets added later are not
 * part of an earlier valuation — adding one asset does not re-value the others.
 */
export type ValuationStatus = "complete" | "unknown" | "partial" | "none";

export interface HoldingSnapshot {
  assetId: number;
  /** Calendar date `yyyy-mm-dd` of this holding record. */
  date: string;
  /** Recorded MONETARY VALUE in `nativeCurrency` — never a quantity. */
  nativeValue: number;
  nativeCurrency: string | null;
}

/** One dated external cash movement, in USD. Positive = cash in. */
export interface DailyExternalFlow {
  date: string;
  flowUsd: number;
}

export interface FlowComputation {
  flows: DailyExternalFlow[];
  /** Legs with an untagged fee (`null`) or a non-zero fee of unknown currency. */
  unknownFeeCount: number;
  /** Cash legs whose currency needed a rate that was not available on that date. */
  unknownRateCount: number;
  /** Dates whose external-flow status cannot be determined (no zero-flow claim). */
  unknownFlowDates: string[];
}

/** A valuation day reconstructed from the holdings on or before it. */
export interface ValuedDay {
  date: string;
  valueUsd: number;
  /** True when at least one holding could not be converted (missing rate/currency). */
  hasUnknownValue: boolean;
  freshAssetCount: number;
  /** Every asset tracked anywhere in the data. */
  trackedAssetCount: number;
  /** Assets that have any holding on or before this date. */
  presentAssetCount: number;
  /** Every asset PRESENT by this date has a fresh holding on it. */
  allTrackedAssetsFresh: boolean;
  valuationStatus: ValuationStatus;
  /** True when every asset present by this date was freshly valued on it. */
  isCompleteValuation: boolean;
  /** True when at least one asset was freshly valued on this date. */
  hasSnapshot: boolean;
  usdToToman: number | null;
  rateDate: string | null;
  /** True when the rate was observed on this exact date (not an older rate). */
  rateMatchesDate: boolean;
}

/** A chart point with value, external flow and (where provable) investment value. */
export interface PerformanceSeriesPoint {
  date: string;
  portfolioValue: number;
  /** External cash that crossed the portfolio boundary that day, in USD. */
  netFlow: number;
  /** Investment-only value, or null when completeness is not provable. */
  performanceValue: number | null;
  valuationStatus: ValuationStatus;
  isCompleteValuation: boolean;
  hasUnknownValue: boolean;
  freshAssetCount: number;
  trackedAssetCount: number;
  /** Latest rate on or before this date, for converting THIS point. */
  usdToToman: number | null;
  rateDate: string | null;
  rateMatchesDate: boolean;
}

export interface TransactionFlowInput {
  transactionType: string;
  quantity: number | null;
  pricePerUnit: number | null;
  fee: number | null;
  transactionDate: Date | null;
  groupId: number | null;
  nativeCurrency: string;
  /** Stage 3 explicit fields; null/undefined on legacy rows. */
  priceCurrency?: string | null;
  isExternal?: boolean | null;
  /** "cash" | "in-kind" for NEW/confirmed rows. */
  quantityKind?: string | null;
  /** Owner-confirmed monetary principal, stored separately from quantity. */
  monetaryAmount?: number | null;
  /** True only for an explicitly identified USDT instrument. */
  isUsdt?: boolean;
}

function toUsd(native: number, nativeCurrency: string | null, usdToToman: number | null): number | null {
  const value = Number.isFinite(native) ? native : null;
  if (value === null) return null;
  const currency = nativeCurrency?.toUpperCase();
  if (currency === "USD") return value;
  if (currency === "TOMAN" || currency === "TMN" || currency === "IRT") {
    return usdToToman !== null && usdToToman > 0 ? value / usdToToman : null;
  }
  return null;
}

/**
 * External cash flows across the portfolio boundary.
 *
 * Only DEPOSIT / WITHDRAW cross the boundary with a provable amount. BUY/SELL
 * role and currency are not proven, and a `group_id` does not establish that a
 * trade was internal, so a BUY/SELL never produces a definite flow: it is
 * reported as uncertain instead, and "absent from flows" must not be read as a
 * confirmed zero. Missing quantity or rate is likewise unknown, never 0.
 * Fees are stored without a currency, so any `null` or non-zero fee marks its
 * date uncertain rather than being converted as USD or silently dropped.
 */
export function computeDailyFlows(
  txs: TransactionFlowInput[],
  rateFor: (date: string) => number | null,
): FlowComputation {
  const byDay = new Map<string, DailyExternalFlow>();
  const uncertain = new Set<string>();
  const credit = (date: string, flow: number) => {
    const row = byDay.get(date) ?? { date, flowUsd: 0 };
    row.flowUsd += flow;
    byDay.set(date, row);
  };

  let unknownFeeCount = 0;
  let unknownRateCount = 0;

  for (const tx of txs) {
    if (!tx.transactionDate) continue;
    const date = tx.transactionDate.toISOString().slice(0, 10);
    const type = tx.transactionType.toUpperCase();

    // Fee currency is never recorded: `null` is unknown and a non-zero fee is
    // an unattributable cost. A known zero fee (0) is not uncertain.
    if (tx.fee === null || tx.fee > 0) {
      unknownFeeCount += 1;
      uncertain.add(date);
    }

    // Stage 3 rows set is_external explicitly, so classification is certain.
    const explicit = tx.isExternal !== null && tx.isExternal !== undefined;
    if (explicit) {
      if (tx.isExternal === false) {
        // Internal trade/transfer: no external flow. A fee remains a real cost
        // in the valuation line and is never stripped as external capital.
        continue;
      }
      if (tx.quantity === null) {
        uncertain.add(date);
        continue;
      }
      // quantity_kind decides the monetary meaning of `quantity`.
      const qk = tx.quantityKind ?? null;
      let currency = tx.priceCurrency ?? null;
      let nativeAmount: number | null = null;
      if (qk === "cash") {
        nativeAmount = tx.monetaryAmount ?? tx.quantity;
      } else if (qk === "in-kind") {
        if (tx.monetaryAmount != null) nativeAmount = tx.monetaryAmount;
        else if (tx.pricePerUnit !== null) nativeAmount = tx.quantity * tx.pricePerUnit;
        else if (tx.isUsdt) {
          nativeAmount = tx.quantity * USDT_USD_PARITY;
          currency = currency ?? "USD";
        }
      }
      if (nativeAmount === null || !currency) {
        uncertain.add(date);
        continue;
      }
      const amount = toUsd(nativeAmount, currency, rateFor(date));
      if (amount === null) {
        unknownRateCount += 1;
        uncertain.add(date);
        continue;
      }
      credit(date, type === "WITHDRAW" ? -amount : amount);
      continue;
    }

    // Legacy rows: previous behavior.
    if (type === "DEPOSIT" || type === "WITHDRAW") {
      if (tx.quantity === null) {
        uncertain.add(date);
        continue;
      }
      const cash = toUsd(tx.quantity, tx.nativeCurrency, rateFor(date));
      if (cash === null) {
        unknownRateCount += 1;
        uncertain.add(date);
        continue;
      }
      credit(date, type === "DEPOSIT" ? cash : -cash);
    } else if (type === "BUY" || type === "SELL") {
      // Role and currency are unconfirmed — no definite external flow.
      uncertain.add(date);
    }
    // TRANSFER crosses no boundary.
  }

  const flows = [...byDay.values()]
    .filter((row) => row.flowUsd !== 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  return { flows, unknownFeeCount, unknownRateCount, unknownFlowDates: [...uncertain].sort() };
}

/**
 * Reconstructs the portfolio valuation for each date. `extraDates` (e.g. flow
 * dates) are carried valuations: they show the recorded sum but are neither a
 * fresh valuation nor a complete one. Rates are resolved per date (latest on or
 * before), so a past date never borrows a future rate.
 */
export function buildValuationDays(
  holdings: HoldingSnapshot[],
  fx: FxPoint[],
  extraDates: string[] = [],
): ValuedDay[] {
  const trackedAssetCount = new Set(holdings.map((holding) => holding.assetId)).size;
  const byAsset = new Map<number, HoldingSnapshot[]>();
  for (const holding of holdings) {
    const rows = byAsset.get(holding.assetId) ?? [];
    rows.push(holding);
    byAsset.set(holding.assetId, rows);
  }
  for (const rows of byAsset.values()) rows.sort((a, b) => (a.date < b.date ? -1 : 1));

  const dates = [...new Set([...holdings.map((holding) => holding.date), ...extraDates])].sort();

  return dates.map((date) => {
    const dated = rateForDate(fx, date);
    const usdToToman = dated ? dated.rate : null;
    let valueUsd = 0;
    let hasUnknownValue = false;
    let freshAssetCount = 0;
    let presentAssetCount = 0;

    for (const rows of byAsset.values()) {
      let latest: HoldingSnapshot | null = null;
      for (const row of rows) {
        if (row.date > date) break;
        latest = row;
      }
      if (!latest) continue;
      presentAssetCount += 1;
      if (latest.date === date) freshAssetCount += 1;
      const converted = toUsd(latest.nativeValue, latest.nativeCurrency, usdToToman);
      if (converted === null) hasUnknownValue = true;
      else valueUsd += converted;
    }

    const allPresentAssetsFresh = presentAssetCount > 0 && freshAssetCount === presentAssetCount;
    const fullyValued = allPresentAssetsFresh && !hasUnknownValue;

    let valuationStatus: ValuationStatus;
    if (freshAssetCount === 0) valuationStatus = "none";
    else if (!fullyValued) valuationStatus = "partial";
    else valuationStatus = "complete";

    return {
      date,
      valueUsd,
      hasUnknownValue,
      freshAssetCount,
      trackedAssetCount,
      presentAssetCount,
      allTrackedAssetsFresh: presentAssetCount > 0 && freshAssetCount === presentAssetCount,
      valuationStatus,
      isCompleteValuation: valuationStatus === "complete",
      hasSnapshot: freshAssetCount > 0,
      usdToToman: dated ? dated.rate : null,
      rateDate: dated ? dated.rateDate : null,
      rateMatchesDate: dated ? dated.rateDate === date : false,
    };
  });
}

/**
 * Value series for the chart. The recorded portfolio value is always shown;
 * the investment-only index is published only when it can be anchored by a
 * provably complete valuation. Otherwise `performanceValue` is null, so the UI
 * cannot mistake recorded value growth for an investment return.
 */
export function buildPerformanceValues(
  days: ValuedDay[],
  flows: DailyExternalFlow[],
): PerformanceSeriesPoint[] {
  const flowByDay = new Map(flows.map((flow) => [flow.date, flow.flowUsd]));
  const firstComplete = days.findIndex((day) => day.isCompleteValuation);

  let performance: number | null = null;
  let pendingFlow = 0;
  if (firstComplete !== -1) {
    performance = days[firstComplete].valueUsd;
  }

  return days.map((day, i) => {
    const flow = flowByDay.get(day.date) ?? 0;
    if (firstComplete !== -1 && i >= firstComplete) {
      if (i === firstComplete) {
        performance = day.valueUsd;
      } else if (day.isCompleteValuation && performance !== null) {
        const base = days[i - 1].valueUsd + pendingFlow + flow;
        performance = base > 0 ? (performance * day.valueUsd) / base : performance;
        pendingFlow = 0;
      } else {
        pendingFlow += flow;
      }
    }
    return {
      date: day.date,
      portfolioValue: day.valueUsd,
      netFlow: flow,
      performanceValue: performance,
      valuationStatus: day.valuationStatus,
      isCompleteValuation: day.isCompleteValuation,
      hasUnknownValue: day.hasUnknownValue,
      freshAssetCount: day.freshAssetCount,
      trackedAssetCount: day.trackedAssetCount,
      usdToToman: day.usdToToman,
      rateDate: day.rateDate,
      rateMatchesDate: day.rateMatchesDate,
    };
  });
}

export type MetricReasonMap = Partial<
  Record<"periodReturn" | "monthlyGrowth" | "monthlyPnl", string>
>;

export interface PerformanceSummaryValues {
  periodReturnPct: number | null;
  monthlyGrowthPct: number | null;
  monthlyPnlUsd: number | null;
  /** Short machine-readable reason for each metric that is null. */
  reasons: MetricReasonMap;
}

const NOT_COMPLETE = "valuation completeness is not provable";

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return (b - a) / 86_400_000;
}

/**
 * Metrics from the investment-only series. Requires TWO provably complete
 * valuations; otherwise every return metric is null WITH a reason, while the
 * recorded-value chart data is untouched.
 */
export function summarizePerformance(
  points: PerformanceSeriesPoint[],
  unknownFlowDates: string[] = [],
): PerformanceSummaryValues {
  const reasons: MetricReasonMap = {};
  const complete = points.filter((point) => point.isCompleteValuation);

  if (complete.length < 2) {
    reasons.periodReturn = NOT_COMPLETE;
    reasons.monthlyGrowth = NOT_COMPLETE;
    reasons.monthlyPnl = NOT_COMPLETE;
    return { periodReturnPct: null, monthlyGrowthPct: null, monthlyPnlUsd: null, reasons };
  }

  const first = complete[0];
  const last = complete[complete.length - 1];
  const unknownInWindow = (from: string, to: string) =>
    unknownFlowDates.some((date) => date >= from && date <= to);

  let periodReturnPct: number | null = null;
  if (unknownInWindow(first.date, last.date)) {
    reasons.periodReturn = "an external flow in the window is not confirmed";
  } else if (first.performanceValue === null || last.performanceValue === null) {
    reasons.periodReturn = NOT_COMPLETE;
  } else if (first.performanceValue > 0) {
    periodReturnPct = (last.performanceValue / first.performanceValue - 1) * 100;
  } else {
    reasons.periodReturn = "opening investment value is not positive";
  }

  const cutoff = new Date(`${last.date}T00:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const cutoffDay = cutoff.toISOString().slice(0, 10);
  const monthlyComplete = complete.filter((point) => point.date >= cutoffDay);

  let monthlyGrowthPct: number | null = null;
  let monthlyPnlUsd: number | null = null;
  if (monthlyComplete.length < 2) {
    reasons.monthlyGrowth = "fewer than two complete valuations in the last 30 days";
    reasons.monthlyPnl = "fewer than two complete valuations in the last 30 days";
  } else {
    const windowFirst = monthlyComplete[0];
    const windowLast = monthlyComplete[monthlyComplete.length - 1];
    // Uncertainty OUTSIDE this window must not invalidate this window's metric.
    if (unknownInWindow(windowFirst.date, windowLast.date)) {
      reasons.monthlyGrowth = "an external flow in the window is not confirmed";
      reasons.monthlyPnl = "an external flow in the window is not confirmed";
    } else {
      const netInflow = points
        .filter((point) => point.date > windowFirst.date && point.date <= windowLast.date)
        .reduce((sum, point) => sum + point.netFlow, 0);
      monthlyGrowthPct =
        windowFirst.performanceValue !== null && windowFirst.performanceValue > 0
          ? ((windowLast.performanceValue ?? 0) / windowFirst.performanceValue - 1) * 100
          : null;
      if (monthlyGrowthPct === null) reasons.monthlyGrowth = "opening investment value is not positive";
      const elapsed = daysBetween(windowFirst.date, windowLast.date);
      monthlyPnlUsd = elapsed > 0 ? windowLast.portfolioValue - windowFirst.portfolioValue - netInflow : null;
      if (monthlyPnlUsd === null) reasons.monthlyPnl = "window spans no time";
    }
  }

  return { periodReturnPct, monthlyGrowthPct, monthlyPnlUsd, reasons };
}
