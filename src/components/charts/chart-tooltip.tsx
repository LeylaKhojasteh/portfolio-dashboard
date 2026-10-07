"use client";

import type { TooltipContentProps } from "recharts";
import type { AllocationSlice, Currency, PerformanceMode, PortfolioPoint } from "@/types";
import { CHART_TOKENS } from "@/lib/chart-theme";
import { formatDate, formatMoney, formatNumber, formatUsdInCurrency } from "@/lib/format";
import { useTranslate } from "@/components/layout/locale-provider";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";

/** Props Recharts injects into a custom `content` element. */
type InjectedTooltipProps = Partial<TooltipContentProps<number, string>>;

type TooltipTone = "positive" | "negative";

interface TooltipRow {
  label: string;
  value: string;
  color?: string;
  muted?: boolean;
  tone?: TooltipTone;
}

function TooltipSurface({ title, rows, footer }: { title: string; rows: TooltipRow[]; footer?: string }) {
  return (
    <div className="z-50 min-w-[212px] rounded-lg border border-line bg-surface p-3 shadow-pop">
      <p className="eyebrow">{title}</p>
      <dl className="mt-2.5 space-y-1.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-6">
            <dt className="flex items-center gap-1.5 text-[11.5px] text-ink-muted">
              {row.color ? (
                <span className="size-1.5 rounded-full" style={{ backgroundColor: row.color }} aria-hidden />
              ) : null}
              {row.label}
            </dt>
            <dd
              className={
                "numeric text-[12px] whitespace-nowrap " +
                (row.tone === "positive"
                  ? "font-semibold text-positive"
                  : row.tone === "negative"
                    ? "font-semibold text-negative"
                    : row.muted
                      ? "text-ink-muted"
                      : "font-semibold tracking-tight text-ink")
              }
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      {footer ? (
        <p className="mt-2.5 border-t border-line-soft pt-2 text-[10.5px] text-ink-faint">{footer}</p>
      ) : null}
    </div>
  );
}

/** Converts a USD amount into the display currency using an explicit rate; "—" when unknown. */
function displayAmount(usd: number, currency: Currency, rate: number | null): string {
  return formatUsdInCurrency(usd, currency, rate, { compact: currency === "TOMAN" });
}

function signedAmount(usd: number, currency: Currency, rate: number | null): string {
  const sign = usd > 0 ? "+" : usd < 0 ? "−" : "";
  return `${sign}${displayAmount(Math.abs(usd), currency, rate)}`;
}

/** Formats a delta that is ALREADY in the display currency. */
function signedDisplayValue(value: number, currency: Currency): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatMoney(Math.abs(value), currency, { compact: currency === "TOMAN" })}`;
}

function signedPercent(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatNumber(Math.abs(value), { digits: 1 })}%`;
}

/** Point enriched by the performance chart with cash-flow-adjusted return fields. */
interface PerformanceTooltipPoint extends PortfolioPoint {
  roi?: number | null;
  roiChange?: number | null;
  valueChange?: number;
  valueVsStart?: number;
  displayValueChange?: number | null;
  displayValueVsStart?: number | null;
  drawdown?: number | null;
  benchmark?: number;
  benchmarkReturn?: number;
}

export function PortfolioTooltip({
  active,
  payload,
  currency = "USD",
  intl = "en-GB",
  mode = "value",
  showBenchmark = false,
}: InjectedTooltipProps & {
  currency: Currency;
  intl?: string;
  mode?: PerformanceMode;
  showBenchmark?: boolean;
}) {
  const t = useTranslate();
  const entry = payload?.[0];
  const point = entry?.payload as PerformanceTooltipPoint | undefined;
  if (!active || !entry || !point) return null;

  const value = Number(point.portfolioValue);
  const roi = point.roi;
  const drawdown = point.drawdown;
  // Use THIS point's dated rate, never a single current rate for the whole series.
  const rate = typeof point.usdToToman === "number" ? point.usdToToman : null;
  const rows: TooltipRow[] = [];

  if (mode === "drawdown") {
    rows.push({
      label: t("performance.mode.drawdown"),
      value: drawdown === null || drawdown === undefined ? "—" : signedPercent(drawdown),
      color: CHART_TOKENS.negative,
      tone: drawdown !== null && drawdown !== undefined && drawdown < 0 ? "negative" : undefined,
    });
    rows.push({ label: t("tooltip.portfolioValue"), value: displayAmount(value, currency, rate), muted: true });
  } else if (mode === "return") {
    rows.push({
      label: t("tooltip.periodReturn"),
      value: roi === null || roi === undefined ? "—" : signedPercent(roi),
      color: CHART_TOKENS.line,
      tone: roi === null || roi === undefined ? undefined : roi >= 0 ? "positive" : "negative",
    });
    if (typeof point.roiChange === "number") {
      rows.push({ label: t("tooltip.change"), value: signedPercent(point.roiChange), muted: true });
    }
    rows.push({ label: t("tooltip.portfolioValue"), value: displayAmount(value, currency, rate), muted: true });
  } else {
    rows.push({
      label: t("tooltip.portfolioValue"),
      value: displayAmount(value, currency, rate),
      color: CHART_TOKENS.line,
    });
    // The change is the difference of two CONVERTED values (each at its own
    // rate), never a USD delta multiplied by a single rate.
    const changeText =
      point.displayValueChange === undefined
        ? typeof point.valueChange === "number"
          ? signedAmount(point.valueChange, currency, rate)
          : null
        : point.displayValueChange === null
          ? "—"
          : signedDisplayValue(point.displayValueChange, currency);
    if (changeText !== null) {
      rows.push({ label: t("tooltip.change"), value: changeText, muted: true });
    }
    const sinceStartText =
      point.displayValueVsStart === undefined
        ? typeof point.valueVsStart === "number"
          ? signedAmount(point.valueVsStart, currency, rate)
          : null
        : point.displayValueVsStart === null
          ? "—"
          : signedDisplayValue(point.displayValueVsStart, currency);
    if (sinceStartText !== null) {
      rows.push({ label: t("tooltip.sinceStart"), value: sinceStartText, muted: true });
    }
  }

  if (showBenchmark && typeof point.benchmark === "number") {
    rows.push({
      label: t("chart.benchmark"),
      value:
        mode === "return"
          ? signedPercent(point.benchmarkReturn ?? 0)
          : displayAmount(point.benchmark, currency, rate),
      color: CHART_TOKENS.gold,
      muted: true,
    });
  }

  if (point.netFlow !== 0) {
    rows.push({ label: t("tooltip.netFlow"), value: signedAmount(point.netFlow, currency, rate), muted: true });
  }

  const footer =
    rate !== null
      ? `${t("tooltip.rate", { rate: formatNumber(rate) })}${point.rateDate ? ` · ${point.rateDate}` : ""}${
          point.rateMatchesDate === false ? ` (${t("tooltip.rateStale")})` : ""
        }`
      : undefined;

  return (
    <TooltipSurface
      title={formatDate(point.date, "long", intl)}
      rows={rows}
      footer={footer}
    />
  );
}

/**
 * Presentational slice card shared by the recharts tooltips and the hover
 * tooltip on the stacked allocation strip, so every allocation surface reads
 * identically. Uses the API rate from the dashboard context.
 */
export function AllocationSliceTooltip({
  slice,
  currency,
}: {
  slice: AllocationSlice;
  currency: Currency;
}) {
  const t = useTranslate();
  const { usdToTomanRate } = useDashboardPreferences();
  const rows: TooltipRow[] = [
    {
      label: t("tooltip.allocation"),
      value: `${formatNumber(slice.percentage, { digits: 1 })}%`,
      color: slice.color,
    },
    { label: t("tooltip.value"), value: displayAmount(slice.value, currency, usdToTomanRate) },
  ];
  if (slice.location) {
    rows.push({ label: t("tooltip.location"), value: slice.location, muted: true });
  }
  return <TooltipSurface title={slice.label} rows={rows} />;
}

export function AllocationTooltip({
  active,
  payload,
  currency = "USD",
}: InjectedTooltipProps & { currency: Currency }) {
  const entry = payload?.[0];
  const slice = entry?.payload as AllocationSlice | undefined;
  if (!active || !slice) return null;

  return <AllocationSliceTooltip slice={slice} currency={currency} />;
}
