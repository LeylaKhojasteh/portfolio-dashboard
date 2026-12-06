import test from "node:test";
import assert from "node:assert/strict";

import { computeAllocation, normalizeCurrency, toTomanValue, toUsdValue } from "./valuation.ts";
import { computeTransactionValue, normalizeTransactionKind } from "./transaction-value.ts";
import {
  buildPerformanceValues,
  buildValuationDays,
  computeDailyFlows,
  summarizePerformance,
} from "./performance-core.ts";
import { buildFxSeries, convertUsd, latestRate, rateAgeDays, rateForDate } from "./fx.ts";
import { toDateOnly } from "./date.ts";
import { formatUsdInCurrency } from "./format.ts";
import { alignValues, filterByRange, rangeDays, valueAsOf } from "./series.ts";

const RATE = 219_000;
const FX = buildFxSeries([
  { date: "2026-08-02", usdToToman: 190_000 },
  { date: "2026-09-02", usdToToman: RATE },
]);

function completePoint(date, portfolioValue, performanceValue, netFlow = 0) {
  return {
    date,
    portfolioValue,
    netFlow,
    performanceValue,
    valuationStatus: "complete",
    isCompleteValuation: true,
    hasUnknownValue: false,
    freshAssetCount: 2,
    trackedAssetCount: 2,
    usdToToman: RATE,
    rateDate: date,
    rateMatchesDate: true,
  };
}

// ---------------------------------------------------------------------------
// Exhibit rate
// ---------------------------------------------------------------------------

test("fx: converts 1 USD at the supplied rate and never uses a hard-coded 100000", () => {
  assert.equal(convertUsd(1, "TOMAN", RATE), 219_000);
  assert.equal(formatUsdInCurrency(1, "TOMAN", RATE), "219,000 تومان");
  assert.notEqual(formatUsdInCurrency(1, "TOMAN", RATE), "100,000 تومان");
});

test("fx: a value is converted exactly once", () => {
  const result = computeAllocation(
    [{ assetId: 9, nativeValue: RATE, nativeCurrency: "TOMAN" }],
    RATE,
  );
  assert.equal(result.holdings[0].valueUsd, 1);
  assert.equal(formatUsdInCurrency(result.holdings[0].valueUsd, "TOMAN", RATE), "219,000 تومان");
});

test("fx: a missing rate yields null / em dash, never 0 or 1", () => {
  assert.equal(convertUsd(1, "TOMAN", null), null);
  assert.equal(formatUsdInCurrency(1, "TOMAN", null), "—");
  assert.equal(toUsdValue(100, "TOMAN", 0), null);
  assert.equal(toTomanValue(100, "USD", 0), null);
  assert.equal(convertUsd(0, "USD", null), 0, "a real zero stays a real zero");
});

test("fx: a past date uses the last rate on or before it, never a future rate", () => {
  assert.equal(rateForDate(FX, "2026-08-15")?.rate, 190_000);
  assert.equal(rateForDate(FX, "2026-08-01"), null);
  assert.equal(rateForDate(FX, "2026-08-15")?.rateDate, "2026-08-02");
  assert.equal(latestRate(FX)?.rate, RATE);
});

// ---------------------------------------------------------------------------
// Dates and rate freshness
// ---------------------------------------------------------------------------

test("dates: a date-only column is not shifted by timezone", () => {
  assert.equal(toDateOnly(new Date(2026, 8, 2)), "2026-09-02");
  assert.equal(toDateOnly(new Date(2026, 2, 10)), "2026-03-10");
});

test("rates: matching the valuation date is not the same as being fresh today", () => {
  const day = buildValuationDays(
    [{ assetId: 1, date: "2026-09-02", nativeValue: 100, nativeCurrency: "USD" }],
    FX,
  )[0];
  assert.equal(day.rateDate, "2026-09-02");
  assert.equal(day.rateMatchesDate, true, "rate was observed on the valuation date");
  assert.equal(rateAgeDays("2026-09-02", "2026-10-06"), 34, "yet it is 34 days old for display");
});

test("dates: the market-rate date never becomes the holding valuation date", () => {
  const day = buildValuationDays(
    [{ assetId: 1, date: "2026-08-15", nativeValue: 100, nativeCurrency: "USD" }],
    FX,
  )[0];
  assert.equal(day.date, "2026-08-15", "valuation date is the holding's own date");
  assert.equal(day.rateDate, "2026-08-02", "rate date is tracked separately");
  assert.equal(day.rateMatchesDate, false, "an older rate does not match the date");
});

test("dates: a transaction date does not create a portfolio valuation", () => {
  const holdings = [
    { assetId: 1, date: "2026-08-02", nativeValue: 100, nativeCurrency: "USD" },
    { assetId: 1, date: "2026-09-02", nativeValue: 110, nativeCurrency: "USD" },
  ];
  const days = buildValuationDays(holdings, FX, ["2026-08-20"]);
  const flowDay = days.find((day) => day.date === "2026-08-20");
  assert.ok(flowDay);
  assert.equal(flowDay.freshAssetCount, 0);
  assert.equal(flowDay.valuationStatus, "none");
  assert.equal(flowDay.hasSnapshot, false);
});

// ---------------------------------------------------------------------------
// Completeness (no 90% heuristic)
// ---------------------------------------------------------------------------

test("completeness: every asset PRESENT at the date must be fresh (later-added asset excluded)", () => {
  const holdings = [
    ...Array.from({ length: 9 }, (_, i) => ({
      assetId: i + 1,
      date: "2026-09-02",
      nativeValue: 100,
      nativeCurrency: "USD",
    })),
    { assetId: 10, date: "2026-10-03", nativeValue: 100, nativeCurrency: "USD" },
  ];
  const days = buildValuationDays(holdings, FX);
  const day = days.find((d) => d.date === "2026-09-02");
  assert.ok(day);
  assert.equal(day.freshAssetCount, 9);
  assert.equal(day.presentAssetCount, 9, "asset 10 is not present on 2026-09-02");
  assert.equal(day.trackedAssetCount, 10);
  assert.equal(day.valuationStatus, "complete");
  assert.equal(day.isCompleteValuation, true);

  const later = days.find((d) => d.date === "2026-10-03");
  assert.equal(later?.presentAssetCount, 10);
  assert.equal(later?.freshAssetCount, 1);
  assert.equal(later?.isCompleteValuation, false, "present-but-stale assets make it partial");
});

test("completeness: all present assets fresh is a complete valuation", () => {
  const holdings = Array.from({ length: 10 }, (_, i) => ({
    assetId: i + 1,
    date: "2026-09-02",
    nativeValue: 100,
    nativeCurrency: "USD",
  }));
  const day = buildValuationDays(holdings, FX)[0];
  assert.equal(day.allTrackedAssetsFresh, true);
  assert.equal(day.valuationStatus, "complete");
  assert.equal(day.isCompleteValuation, true);
});

test("dates: a later holding does not refresh the other holdings", () => {
  const holdings = [
    { assetId: 1, date: "2026-09-02", nativeValue: 100, nativeCurrency: "USD" },
    { assetId: 2, date: "2026-09-02", nativeValue: 100, nativeCurrency: "USD" },
    { assetId: 4, date: "2026-10-03", nativeValue: 150, nativeCurrency: "USD" },
  ];
  const days = buildValuationDays(holdings, FX);
  const october = days.find((day) => day.date === "2026-10-03");
  assert.ok(october);
  assert.equal(october.freshAssetCount, 1, "only the later asset is fresh");
  assert.equal(october.trackedAssetCount, 3);
  assert.equal(days.find((d) => d.date === "2026-09-02")?.freshAssetCount, 2);
  assert.equal(october.isCompleteValuation, false);
});

test("dates: each date is valued with only the assets present then", () => {
  const holdings = [
    { assetId: 1, date: "2026-03-10", nativeValue: 150, nativeCurrency: "USD" },
    { assetId: 2, date: "2026-09-02", nativeValue: 100, nativeCurrency: "USD" },
  ];
  const days = buildValuationDays(holdings, FX);
  const first = days.find((day) => day.date === "2026-03-10");
  assert.ok(first);
  assert.equal(first.presentAssetCount, 1);
  assert.equal(first.isCompleteValuation, true, "only asset 1 exists then");

  const second = days.find((day) => day.date === "2026-09-02");
  assert.equal(second?.presentAssetCount, 2);
  assert.equal(second?.freshAssetCount, 1);
  assert.equal(second?.isCompleteValuation, false, "asset 1 is stale on 2026-09-02");
});

test("performance: a complete recorded valuation enables the investment index", () => {
  const days = buildValuationDays(
    [
      { assetId: 1, date: "2026-08-02", nativeValue: 100, nativeCurrency: "USD" },
      { assetId: 2, date: "2026-08-02", nativeValue: 100, nativeCurrency: "USD" },
      { assetId: 1, date: "2026-09-02", nativeValue: 120, nativeCurrency: "USD" },
      { assetId: 2, date: "2026-09-02", nativeValue: 120, nativeCurrency: "USD" },
    ],
    FX,
  );
  const points = buildPerformanceValues(days, []);
  assert.equal(points.length, 2);
  assert.equal(points[0].portfolioValue, 200);
  assert.equal(points[1].portfolioValue, 240);
  assert.ok(points[1].performanceValue !== null, "complete valuations produce an index");

  const summary = summarizePerformance(points);
  assert.ok(Math.abs((summary.periodReturnPct ?? 0) - 20) < 1e-9, "240/200-1 = 20%");
});

// ---------------------------------------------------------------------------
// Valuation
// ---------------------------------------------------------------------------

test("valuation: converts a recorded USD value without treating it as a quantity", () => {
  const result = computeAllocation([{ assetId: 5, nativeValue: 464, nativeCurrency: "USD" }], RATE);
  const [holding] = result.holdings;
  assert.equal(holding.valueUsd, 464);
  assert.equal(holding.valueToman, 464 * RATE);
  assert.equal(holding.weight, 100);
  assert.equal(result.isComplete, true);
});

test("valuation: a genuinely empty portfolio legitimately totals zero", () => {
  const result = computeAllocation([], RATE);
  assert.equal(result.totalValueUsd, 0);
  assert.equal(result.isComplete, true);
});

test("valuation: totals and allocation weights share one basis", () => {
  const result = computeAllocation(
    [
      { assetId: 1, nativeValue: 200, nativeCurrency: "USD" },
      { assetId: 2, nativeValue: 200, nativeCurrency: "USD" },
    ],
    RATE,
  );
  assert.equal(result.totalValueUsd, 400);
  assert.equal(result.holdings[0].weight, 50);
});

test("valuation: an unknown currency is unknown, not assumed", () => {
  assert.equal(normalizeCurrency("XYZ"), null);
  assert.equal(toUsdValue(100, null, RATE), null);
});

// ---------------------------------------------------------------------------
// Transactions and fees
// ---------------------------------------------------------------------------

test("transactions: deposits and withdrawals are cash in their native currency", () => {
  const deposit = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 30,
    pricePerUnit: null,
    fee: null,
    nativeCurrency: "USD",
  });
  assert.equal(deposit.value, 24);
  assert.equal(deposit.valueCurrency, "USD");

  const withdraw = computeTransactionValue({
    transactionType: "WITHDRAW",
    quantity: 4_000_000,
    pricePerUnit: 20_000_000,
    fee: 0,
    nativeCurrency: "TOMAN",
  });
  assert.equal(withdraw.value, 4_000_000);
  assert.equal(withdraw.valueCurrency, "TOMAN");
});

test("transactions: an unconfirmed BUY/SELL notional is currency-unknown", () => {
  const buy = computeTransactionValue({
    transactionType: "BUY",
    quantity: 10,
    pricePerUnit: 200_000,
    fee: 0,
    nativeCurrency: "USD",
  });
  assert.equal(buy.value, null);
  assert.equal(buy.valueCurrency, null);
  assert.equal(buy.amount, 10);
});

test("transactions: a transfer is internal and carries no monetary value", () => {
  const projection = computeTransactionValue({
    transactionType: "TRANSFER",
    quantity: 0.00334515,
    pricePerUnit: 84_600,
    fee: 4,
    nativeCurrency: "USD",
  });
  assert.equal(projection.value, null);
  assert.equal(projection.valueCurrency, null);
  assert.equal(projection.amount, 0.00334515);
});

test("transactions: fee zero is known, fee null is unknown, and neither is assumed USD", () => {
  const zero = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 10,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "USD",
  });
  assert.equal(zero.fee, 0);
  assert.equal(zero.feeCurrency, null);

  const unknown = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 10,
    pricePerUnit: null,
    fee: null,
    nativeCurrency: "USD",
  });
  assert.equal(unknown.fee, null);
  assert.equal(unknown.feeCurrency, null);
  assert.equal(normalizeTransactionKind("FEE"), null);
});

test("fees: an untagged fee is reported, never converted as USD", () => {
  const { flows, unknownFeeCount, unknownRateCount } = computeDailyFlows(
    [
      {
        transactionType: "TRANSFER",
        quantity: 0.00334515,
        pricePerUnit: 84_600,
        fee: 4,
        transactionDate: new Date("2026-09-20T00:00:00Z"),
        groupId: null,
        nativeCurrency: "USD",
      },
    ],
    () => RATE,
  );
  assert.deepEqual(flows, []);
  assert.equal(unknownFeeCount, 1);
  assert.equal(unknownRateCount, 0);
});

test("fees: cash with no dated rate is unknown, not defaulted", () => {
  const { flows, unknownRateCount } = computeDailyFlows(
    [
      {
        transactionType: "WITHDRAW",
        quantity: 4_000_000,
        pricePerUnit: null,
        fee: 0,
        transactionDate: new Date("2026-07-01T00:00:00Z"),
        groupId: null,
        nativeCurrency: "TOMAN",
      },
    ],
    () => null,
  );
  assert.deepEqual(flows, []);
  assert.equal(unknownRateCount, 1);
});

// ---------------------------------------------------------------------------
// Metric formulas (synthetic complete valuations)
// ---------------------------------------------------------------------------

test("performance: an internal fee drags investment return instead of vanishing", () => {
  const summary = summarizePerformance([
    completePoint("2026-03-01", 100, 100),
    completePoint("2026-03-20", 99, 99),
  ]);
  assert.ok(Math.abs((summary.periodReturnPct ?? 0) - -1) < 1e-9);
});

test("performance: monthly PnL is end - start - net external inflow", () => {
  const summary = summarizePerformance([
    completePoint("2026-03-01", 100, 100),
    completePoint("2026-03-20", 220, 110, 100),
  ]);
  assert.equal(summary.monthlyPnlUsd, 20);
  assert.equal(Math.round(summary.monthlyGrowthPct ?? NaN), 10);
});

test("performance: capital inflow without price change is not investment profit", () => {
  const summary = summarizePerformance([
    completePoint("2026-03-01", 100, 100),
    completePoint("2026-03-10", 150, 100, 50),
  ]);
  assert.equal(summary.monthlyPnlUsd, 0);
  assert.equal(summary.monthlyGrowthPct, 0);
});

test("performance: an unsupported metric is null with a reason and does not drop the others", () => {
  const summary = summarizePerformance([
    completePoint("2026-01-01", 100, 100),
    completePoint("2026-06-01", 110, 110),
  ]);
  assert.ok(Math.abs((summary.periodReturnPct ?? 0) - 10) < 1e-9);
  assert.equal(summary.monthlyGrowthPct, null);
  assert.ok(summary.reasons.monthlyGrowth);
});

// ---------------------------------------------------------------------------
// Item 4: currency aliases
// ---------------------------------------------------------------------------

test("valuation: IRR is not treated as Toman; Toman aliases are unchanged", () => {
  assert.equal(normalizeCurrency("IRR"), null, "Rial must not be read as Toman");
  assert.equal(normalizeCurrency("IRT"), "TOMAN");
  assert.equal(normalizeCurrency("TMN"), "TOMAN");
  assert.equal(normalizeCurrency("TOMAN"), "TOMAN");
});

// ---------------------------------------------------------------------------
// Item 2: null preservation across valuation
// ---------------------------------------------------------------------------

test("valuation: unknown values stay null and are never coerced to 0 or USD", () => {
  const result = computeAllocation(
    [
      { assetId: 1, nativeValue: null, nativeCurrency: "USD" },
      { assetId: 2, nativeValue: 100, nativeCurrency: "IRR" },
    ],
    RATE,
  );
  assert.equal(result.holdings[0].missing, true);
  assert.equal(result.holdings[0].valueUsd, null);
  assert.equal(result.holdings[0].weight, null);
  assert.equal(result.holdings[1].valueUsd, null, "IRR is unknown, not Toman");
  assert.equal(result.holdings[1].nativeCurrency, null);
  assert.equal(result.usdComplete, false);
  assert.equal(result.totalValueUsd, 0);
});

test("valuation: an empty portfolio differs from a portfolio of unknown values", () => {
  const empty = computeAllocation([], RATE);
  assert.equal(empty.hasAssets, false);
  assert.equal(empty.totalValueUsd, 0);

  const unknown = computeAllocation([{ assetId: 1, nativeValue: 5, nativeCurrency: "IRR" }], RATE);
  assert.equal(unknown.hasAssets, true);
  assert.equal(unknown.totalValueUsd, 0);
  assert.equal(unknown.usdComplete, false, "zero here is partial, not a valid whole");
});

// ---------------------------------------------------------------------------
// Item 5: date-based range filter and alignment
// ---------------------------------------------------------------------------

test("series: the 30-day window drops records outside it (count != days)", () => {
  const series = [
    { date: "2026-08-01", value: 1 },
    { date: "2026-09-20", value: 2 },
    { date: "2026-10-03", value: 3 },
  ];
  const out = filterByRange(series, "1M");
  assert.deepEqual(
    out.map((item) => item.date),
    ["2026-09-20", "2026-10-03"],
  );
  assert.equal(rangeDays("1M"), 30);
});

test("series: alignment is by date, not length, and never borrows a future value", () => {
  const source = [
    { date: "2026-08-02", value: 63_000 },
    { date: "2026-09-02", value: 77_300 },
  ];
  const dates = ["2026-07-01", "2026-08-15", "2026-09-02", "2026-10-03"];
  assert.deepEqual(alignValues(source, dates), [null, 63_000, 77_300, 77_300]);
  assert.equal(valueAsOf(source, "2026-07-01"), null, "nothing before the first observation");
  assert.deepEqual(valueAsOf(source, "2026-08-15"), {
    value: 63_000,
    date: "2026-08-02",
    stale: true,
  });
});

test("display: a Toman change is the difference of two converted values", () => {
  const first = convertUsd(100, "TOMAN", 190_000);
  const second = convertUsd(200, "TOMAN", 219_000);
  assert.equal(second - first, 24_800_000);
  assert.notEqual(
    second - first,
    convertUsd(100, "TOMAN", 219_000),
    "must not multiply a USD delta by one rate",
  );
});

// ---------------------------------------------------------------------------
// Item 6: flow uncertainty
// ---------------------------------------------------------------------------

test("flows: a BUY/SELL produces no definite flow and is reported as uncertain", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [
      {
        transactionType: "BUY",
        quantity: 1,
        pricePerUnit: 10,
        fee: 0,
        transactionDate: new Date("2026-09-10T00:00:00Z"),
        groupId: 3,
        nativeCurrency: "USD",
      },
    ],
    () => RATE,
  );
  assert.deepEqual(flows, [], "role/currency unconfirmed -> no definite external flow");
  assert.deepEqual(unknownFlowDates, ["2026-09-10"]);
});

test("flows: a null quantity deposit is unknown, not zero", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [
      {
        transactionType: "DEPOSIT",
        quantity: null,
        pricePerUnit: null,
        fee: 0,
        transactionDate: new Date("2026-09-11T00:00:00Z"),
        groupId: null,
        nativeCurrency: "USD",
      },
    ],
    () => RATE,
  );
  assert.deepEqual(flows, []);
  assert.deepEqual(unknownFlowDates, ["2026-09-11"]);
});

test("flows: a null fee is uncertain; a zero fee is known", () => {
  const base = {
    transactionType: "DEPOSIT",
    quantity: 10,
    pricePerUnit: null,
    transactionDate: new Date("2026-09-12T00:00:00Z"),
    groupId: null,
    nativeCurrency: "USD",
  };
  const nullFee = computeDailyFlows([{ ...base, fee: null }], () => RATE);
  assert.equal(nullFee.unknownFeeCount, 1);
  assert.ok(nullFee.unknownFlowDates.includes("2026-09-12"));

  const zeroFee = computeDailyFlows([{ ...base, fee: 0 }], () => RATE);
  assert.equal(zeroFee.unknownFeeCount, 0);
  assert.deepEqual(zeroFee.unknownFlowDates, []);
  assert.equal(zeroFee.flows.length, 1);
});

test("performance: an uncertain flow inside the window invalidates that metric only", () => {
  const points = [completePoint("2026-03-01", 100, 100), completePoint("2026-03-20", 120, 120)];

  const inside = summarizePerformance(points, ["2026-03-10"]);
  assert.equal(inside.periodReturnPct, null);
  assert.ok(inside.reasons.periodReturn, "metric carries a reason");

  const outside = summarizePerformance(points, ["2026-01-01"]);
  assert.ok(Math.abs((outside.periodReturnPct ?? 0) - 20) < 1e-9, "uncertainty outside the window is ignored");
});
