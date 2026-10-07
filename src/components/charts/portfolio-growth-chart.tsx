"use client";

import { useId, useMemo, useCallback } from "react";
import {
  Area,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Currency, DateRange, PerformanceMode, PortfolioPoint } from "@/types";
import { CHART_TOKENS } from "@/lib/chart-theme";
import { formatDate, formatMoney } from "@/lib/format";
import { buildPerformanceSeries } from "@/lib/performance";
import { DATE_RANGE_OPTIONS } from "@/lib/constants";
import { alignValues, filterByRange, type DatedValue } from "@/lib/series";
import { PortfolioTooltip } from "@/components/charts/chart-tooltip";
import { useTranslate } from "@/components/layout/locale-provider";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";

interface PortfolioGrowthChartProps {
  allPoints: PortfolioPoint[];
  allBenchmark: number[];
  /** Dates aligned 1:1 with `allBenchmark`, used to align by date (not index). */
  allBenchmarkDates?: string[];
  currency: Currency;
  range: DateRange;
  /** Whether the primary series is raw value, adjusted return or drawdown. */
  mode?: PerformanceMode;
  /** Whether the benchmark overlay is visible. */
  showBenchmark?: boolean;
  /** BCP-47 tag of the active locale, used for axis and tooltip dates. */
  intl?: string;
  /** Called when the user finishes dragging the brush. */
  onRangeChange?: (range: DateRange) => void;
}

function axisMoney(value: number, currency: Currency): string {
  return formatMoney(value, currency, { compact: true });
}

function axisPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Area + line portfolio chart with baseline, average, benchmark and flow markers. */
export function PortfolioGrowthChart({
  allPoints,
  allBenchmark,
  allBenchmarkDates = [],
  currency,
  range,
  mode = "value",
  showBenchmark = false,
  intl = "en-GB",
  onRangeChange,
}: PortfolioGrowthChartProps) {
  const t = useTranslate();
  const reducedMotion = usePrefersReducedMotion();
  const gradientId = `portfolio-area-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const tickDateStyle = range === "1Y" ? "month" : "axis";

  // The window ends at the portfolio series' own last date, so every consumer
  // shares the same end basis. Filtering is by real date, not record count.
  const endDate = allPoints[allPoints.length - 1]?.date;
  const points = useMemo(() => filterByRange(allPoints, range, endDate), [allPoints, range, endDate]);

  const benchmark = useMemo(() => {
    if (!allBenchmarkDates.length) return allBenchmark.map(() => null);
    const dated: DatedValue[] = allBenchmark
      .map((value, i) => ({ date: allBenchmarkDates[i], value }))
      .filter((item): item is DatedValue => typeof item.date === "string" && Number.isFinite(item.value))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    // Align to portfolio point dates; a date before the first source is null.
    return alignValues(dated, points.map((point) => point.date));
  }, [allBenchmark, allBenchmarkDates, points]);

  // Value mode is converted per point with THAT point's dated rate, so a past
  // valuation never borrows today's rate. Points without a usable rate become
  // gaps (null) rather than a fabricated number. Change is the difference of two
  // converted values, each at its own rate — never a USD delta at one rate.
  const series = useMemo(() => {
    const base = buildPerformanceSeries(points, benchmark);
    const toDisplay = (usd: number, rate: number | null): number | null =>
      currency === "USD" ? usd : rate !== null && rate > 0 ? usd * rate : null;
    const displayValues = base.map((point) => {
      const rate = typeof point.usdToToman === "number" ? point.usdToToman : null;
      return toDisplay(point.portfolioValue, rate);
    });
    const firstDisplay = displayValues[0] ?? null;
    return base.map((point, i) => {
      const rate = typeof point.usdToToman === "number" ? point.usdToToman : null;
      const displayValue = displayValues[i];
      const previousDisplay = i > 0 ? displayValues[i - 1] : null;
      return {
        ...point,
        displayValue,
        displayBenchmark:
          typeof point.benchmark === "number" ? toDisplay(point.benchmark, rate) : undefined,
        displayValueChange:
          displayValue !== null && previousDisplay !== null ? displayValue - previousDisplay : null,
        displayValueVsStart:
          displayValue !== null && firstDisplay !== null ? displayValue - firstDisplay : null,
      };
    });
  }, [points, benchmark, currency]);

  const baseline = series[0]?.displayValue ?? 0;
  const average =
    series.reduce((total, point) => total + (point.displayValue ?? 0), 0) / Math.max(series.length, 1);

  const isPercent = mode !== "value";
  const dataKey = mode === "value" ? "displayValue" : mode === "return" ? "roi" : "drawdown";
  const benchmarkKey = mode === "return" ? "benchmarkReturn" : "displayBenchmark";
  const areaColor = mode === "drawdown" ? CHART_TOKENS.negative : CHART_TOKENS.line;
  const showFlowDots = mode !== "drawdown";
  const flows = showFlowDots ? series.filter((point) => point.netFlow !== 0) : [];
  const showBrush = series.length > 40;
  const showCompare = showBenchmark && mode !== "drawdown";

  const handleBrushDragEnd = useCallback(
    ({ startIndex, endIndex }: { startIndex: number; endIndex: number }) => {
      if (!onRangeChange) return;
      const start = Math.max(0, Math.min(startIndex, endIndex));
      const end = Math.min(series.length - 1, Math.max(startIndex, endIndex));
      const startDate = series[start]?.date;
      const endDate = series[end]?.date;
      if (startDate && endDate) {
        const option = DATE_RANGE_OPTIONS.find((opt) => {
          const optPoints = filterByRange(allPoints, opt.value, allPoints[allPoints.length - 1]?.date);
          return optPoints[0]?.date === startDate && optPoints[optPoints.length - 1]?.date === endDate;
        });
        if (option) onRangeChange(option.value);
      }
    },
    [series, allPoints, onRangeChange],
  );

  return (
    <div className="h-[212px] w-full overflow-hidden sm:h-[248px] lg:h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={series} margin={{ top: 14, right: 14, bottom: 2, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={areaColor} stopOpacity={0.3} />
              <stop offset="62%" stopColor={areaColor} stopOpacity={0.08} />
              <stop offset="100%" stopColor={areaColor} stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid vertical={false} stroke={CHART_TOKENS.grid} strokeDasharray="2 6" />
          <XAxis
            dataKey="date"
            tickFormatter={(date: string) => formatDate(date, tickDateStyle, intl)}
            tickLine={false}
            axisLine={false}
            minTickGap={28}
            dy={6}
            tick={{ fill: CHART_TOKENS.axis, fontSize: 11 }}
          />
          <YAxis
            tickFormatter={(value: number) => (isPercent ? axisPercent(value) : axisMoney(value, currency))}
            tickLine={false}
            axisLine={false}
            width={isPercent ? 48 : 64}
            tickMargin={8}
            tick={{ fill: CHART_TOKENS.axis, fontSize: 11 }}
            domain={
              isPercent
                ? [(min: number) => Math.min(min - 1, 0), (max: number) => Math.max(max + 1, 0)]
                : [(min: number) => min * 0.94, (max: number) => max * 1.06]
            }
          />

          <Tooltip
            content={
              <PortfolioTooltip
                currency={currency}
                intl={intl}
                mode={mode}
                showBenchmark={showCompare}
              />
            }
            cursor={{ stroke: CHART_TOKENS.axisStrong, strokeWidth: 1, strokeDasharray: "4 4" }}
          />

          <Area
            type="monotone"
            dataKey={dataKey}
            stroke="none"
            fill={`url(#${gradientId})`}
            isAnimationActive={!reducedMotion}
            animationDuration={700}
          />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={areaColor}
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4.5, strokeWidth: 2.5, stroke: CHART_TOKENS.tooltipSurface }}
            isAnimationActive={!reducedMotion}
            animationDuration={700}
          />

          {showCompare ? (
            <Line
              type="monotone"
              dataKey={benchmarkKey}
              stroke={CHART_TOKENS.gold}
              strokeWidth={1.6}
              strokeDasharray="4 3"
              dot={false}
              activeDot={false}
              isAnimationActive={!reducedMotion}
              animationDuration={700}
            />
          ) : null}

          {/* Deposits and withdrawals — explains the jumps in the value line. */}
          {flows.map((point) => (
            <ReferenceDot
              key={point.date}
              x={point.date}
              y={mode === "return" ? point.roi ?? 0 : point.displayValue ?? 0}
              r={3}
              fill={CHART_TOKENS.gold}
              stroke={CHART_TOKENS.tooltipSurface}
              strokeWidth={1.5}
            />
          ))}

          {isPercent ? (
            <ReferenceLine y={0} stroke={CHART_TOKENS.axis} strokeOpacity={0.55} strokeDasharray="4 4" />
          ) : (
            <>
              <ReferenceLine
                y={baseline}
                stroke={CHART_TOKENS.gold}
                strokeDasharray="5 5"
                strokeOpacity={0.8}
                label={{
                  value: t("chart.baseline"),
                  position: "insideBottomRight",
                  fill: CHART_TOKENS.gold,
                  fontSize: 10,
                }}
              />
              <ReferenceLine
                y={average}
                stroke={CHART_TOKENS.gold}
                strokeDasharray="5 5"
                strokeOpacity={0.4}
                label={{
                  value: t("chart.average"),
                  position: "insideTopRight",
                  fill: CHART_TOKENS.gold,
                  fontSize: 10,
                }}
              />
            </>
          )}

          {showBrush ? (
            <Brush
              key={range}
              dataKey="date"
              height={22}
              onDragEnd={handleBrushDragEnd}
              travellerWidth={7}
              stroke={CHART_TOKENS.axis}
              fill={CHART_TOKENS.track}
              tickFormatter={(date: string) => formatDate(date, "axis", intl)}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
