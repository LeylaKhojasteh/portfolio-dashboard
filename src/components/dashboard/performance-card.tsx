"use client";

import { useMemo, useState, useEffect } from "react";
import type { DateRange, PerformanceMode } from "@/types";
import { cx } from "@/lib/cx";
import { CHART_TOKENS } from "@/lib/chart-theme";
import { formatMoney, formatNumber, toToman } from "@/lib/format";
import {
  computeFxEffect,
  computePerformanceMetrics,
  buildPerformanceSeries,
} from "@/lib/performance";
import { DATE_RANGE_OPTIONS } from "@/lib/constants";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { PortfolioGrowthChart } from "@/components/charts/portfolio-growth-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { getPerformance } from "@/lib/api-client/performance";
import type { PerformanceApiResponse } from "@/lib/api-client/performance";

function signedPercent(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatNumber(Math.abs(value), { digits: 1 })}%`;
}

function toneClass(value: number): string {
  if (value > 0) return "text-positive";
  if (value < 0) return "text-negative";
  return "text-ink";
}

function sliceByRange<T>(series: T[], range: DateRange): T[] {
  const days = DATE_RANGE_OPTIONS.find((option) => option.value === range)?.days ?? 365;
  return series.slice(Math.max(series.length - days, 0));
}

/** Row 2 left — portfolio value over the selected window. */
export function PerformanceCard() {
  const t = useTranslate();
  const { intl } = useLocale();
  const { currency, dateRange, setDateRange } = useDashboardPreferences();
  const [mode, setMode] = useState<PerformanceMode>("value");
  const [showBenchmark, setShowBenchmark] = useState(false);

  const [data, setData] = useState<PerformanceApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getPerformance()
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load performance data");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const points = useMemo(() => {
    if (!data) return [];
    return sliceByRange(data.portfolio, dateRange);
  }, [data, dateRange]);

  const btc = useMemo(() => {
    if (!data) return [];
    return sliceByRange(data.btc, dateRange);
  }, [data, dateRange]);

  const rates = useMemo(() => {
    if (!data) return [];
    return sliceByRange(data.rates, dateRange);
  }, [data, dateRange]);

  const series = useMemo(() => buildPerformanceSeries(points, btc), [points, btc]);
  const metrics = useMemo(() => computePerformanceMetrics(series), [series]);
  const fxEffect = useMemo(() => computeFxEffect(rates), [rates]);

  const first = points[0]?.value ?? 0;
  const last = points[points.length - 1]?.value ?? 0;
  const changePercent = first === 0 ? 0 : ((last - first) / first) * 100;

  const money = (usd: number) =>
    formatMoney(currency === "USD" ? usd : toToman(usd), currency, { compact: currency === "TOMAN" });

  const rangeLabelKey = DATE_RANGE_OPTIONS.find((option) => option.value === dateRange)?.labelKey;
  const rangeLabel = rangeLabelKey ? t(rangeLabelKey) : dateRange;

  const modeOptions = [
    { value: "value" as const, label: t("performance.mode.value") },
    { value: "return" as const, label: t("performance.mode.return") },
    { value: "drawdown" as const, label: t("performance.mode.drawdown") },
  ];

  const stats: { label: string; value: string; tone?: string }[] = [
    { label: t("performance.metrics.return"), value: metrics.periodReturn !== null ? signedPercent(metrics.periodReturn) : "—", tone: metrics.periodReturn !== null ? toneClass(metrics.periodReturn) : undefined },
    { label: t("performance.metrics.maxDrawdown"), value: metrics.maxDrawdown !== null ? signedPercent(metrics.maxDrawdown) : "—", tone: metrics.maxDrawdown !== null ? toneClass(metrics.maxDrawdown) : undefined },
    { label: t("performance.metrics.volatility"), value: metrics.volatility !== null ? `${formatNumber(metrics.volatility, { digits: 1 })}%` : "—" },
    { label: t("performance.metrics.bestDay"), value: metrics.bestDay !== null ? signedPercent(metrics.bestDay) : "—", tone: metrics.bestDay !== null ? toneClass(metrics.bestDay) : undefined },
  ];
  if (currency === "TOMAN" && fxEffect !== null) {
    stats.push({ label: t("performance.metrics.fxEffect"), value: signedPercent(fxEffect), tone: toneClass(fxEffect) });
  }

  if (loading) {
    return (
      <Card className="h-full">
        <CardHeader
          title={t("performance.title")}
          action={
            <div className="flex flex-col items-start sm:items-end">
              <p className="eyebrow text-gold">{t("performance.value")}</p>
              <p className="numeric mt-1 text-[1.15rem] leading-none font-semibold tracking-tight text-gold-deep">
                —
              </p>
            </div>
          }
        />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          {"Loading..."}
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full">
        <CardHeader
          title={t("performance.title")}
          action={
            <div className="flex flex-col items-start sm:items-end">
              <p className="eyebrow text-gold">{t("performance.value")}</p>
              <p className="numeric mt-1 text-[1.15rem] leading-none font-semibold tracking-tight text-gold-deep">
                —
              </p>
            </div>
          }
        />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-negative">
          {error}
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader
        title={t("performance.title")}
        action={
          <div className="flex flex-col items-start sm:items-end">
            <p className="eyebrow text-gold">{t("performance.value")}</p>
            <p className="numeric mt-1 flex items-baseline gap-2 text-[1.15rem] leading-none font-semibold tracking-tight text-gold-deep">
              {money(last)}
              <span className={changePercent >= 0 ? "text-positive" : "text-negative"}>
                {changePercent >= 0 ? "+" : ""}{formatNumber(changePercent, { digits: 1 })}%
              </span>
            </p>
            <p className="mt-1 text-[10.5px] text-ink-muted">
              {t("performance.observations", { count: points.length, range: rangeLabel })}
            </p>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-1">
        <div className="flex items-center gap-3 text-[10.5px] text-ink-muted">
          <span className="flex items-center gap-1.5">
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: CHART_TOKENS.line }}
              aria-hidden
            />
            {t("chart.portfolio")}
          </span>
          {showBenchmark && mode !== "drawdown" ? (
            <span className="flex items-center gap-1.5">
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: CHART_TOKENS.gold }}
                aria-hidden
              />
              {t("chart.benchmark")}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBenchmark((value) => !value)}
            aria-pressed={showBenchmark}
            disabled={mode === "drawdown"}
            className={cx(
              "inline-flex h-8 shrink-0 items-center rounded-md border px-2.5 text-[11px] font-medium transition-[color,border-color,background-color,transform] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
              showBenchmark && mode !== "drawdown"
                ? "border-accent-line bg-accent-soft text-accent-deep"
                : "border-line bg-surface text-ink-soft hover:text-ink",
            )}
          >
            {t("chart.benchmark")}
          </button>

          <SegmentedControl
            ariaLabel={t("performance.title")}
            options={modeOptions}
            value={mode}
            onChange={setMode}
          />
        </div>
      </div>

      <div className="flex-1 px-1 pb-1">
        {data && (
          <PortfolioGrowthChart
            allPoints={data.portfolio}
            allBenchmark={data.btc}
            currency={currency}
            range={dateRange}
            mode={mode}
            showBenchmark={showBenchmark}
            intl={intl}
            onRangeChange={(option) => {
              setDateRange(option);
            }}
          />
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line-soft px-3 py-2.5 sm:grid-cols-4 xl:grid-cols-5">
        {stats.map((stat) => (
          <div key={stat.label} className="min-w-0">
            <dt className="eyebrow truncate">{stat.label}</dt>
            <dd className={cx("numeric mt-1 text-[12.5px] font-semibold tracking-tight", stat.tone ?? "text-ink")}>
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
