"use client";

import dynamic from "next/dynamic";
import type { PaletteKey } from "@/lib/chart-theme";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { formatNumber, formatUsdInCurrency } from "@/lib/format";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { getAllocationSnapshot, type AllocationSnapshotDto } from "@/lib/api-client/allocation-snapshot";
import { PortfolioEmptyNotice, RetryNotice } from "@/components/dashboard/portfolio-state";

const AllocationDonutChart = dynamic(
  () => import("@/components/charts/allocation-donut-chart").then((mod) => mod.AllocationDonutChart),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto h-[132px] w-full max-w-[248px] animate-pulse rounded-full bg-surface-sunken/40" />
    ),
  },
);

/** Row 2 right — donut of weights plus a colour-matched, column-aligned legend. */
export function AllocationDonutCard() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency, usdToTomanRate } = useDashboardPreferences();
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  const [snapshot, setSnapshot] = useState<AllocationSnapshotDto | null>(null);
  const slices = snapshot?.slices ?? [];
  // This card values everything at the last recorded update, not at live FX.
  const valuationRate = snapshot?.usdToTomanRate ?? usdToTomanRate;
  const money = (usd: number | null) =>
    formatUsdInCurrency(usd, currency, valuationRate, { compact: currency === "TOMAN" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAllocationSnapshot(selectedId, locale)
      .then((data) => {
        if (!cancelled) {
          setSnapshot(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load allocation");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [locale, selectedId, attempt]);

  if (portfoliosLoading || (selectedId !== null && loading)) {
    return (
      <Card className="h-full">
        <CardHeader title={t("donut.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          {"Loading..."}
        </div>
      </Card>
    );
  }

  if (listErrorKind !== null) {
    return <RetryNotice message={listError ?? t("portfolio.loadError")} onRetry={() => void refreshPortfolios()} className="h-full" />;
  }

  if (selectedId === null) {
    return <PortfolioEmptyNotice className="h-full" />;
  }

  if (error) {
    return (
      <Card className="h-full">
        <CardHeader title={t("donut.title")} />
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-[11px] text-negative">
          {error}
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="rounded border border-line bg-surface-sunken px-2.5 py-1 text-[10.5px] font-semibold text-ink"
          >
            {t("portfolio.retry")}
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader title={t("donut.title")} />

      <div className="px-4">
        <AllocationDonutChart data={slices} currency={currency} rate={valuationRate} />
      </div>

      <div className="mt-auto">
        <div className="grid grid-cols-[minmax(0,1fr)_44px_38px_minmax(118px,auto)] items-center gap-2 border-t border-line-soft px-4 py-1">
          <span className="th-eyebrow">{t("donut.colAsset")}</span>
          <span className="th-eyebrow">{t("donut.colLocation")}</span>
          <span className="th-eyebrow text-end">{t("donut.colWeight")}</span>
          <span className="th-eyebrow text-end">{t("donut.colValue")}</span>
        </div>
        <ul className="divide-y divide-line-soft">
          {slices.map((slice) => (
            <li
              key={slice.assetId}
              title={slice.location ? `${slice.label} · ${slice.location}` : slice.label}
              className="grid grid-cols-[minmax(0,1fr)_44px_38px_minmax(118px,auto)] items-center gap-2 px-4 py-1 transition-colors hover:bg-accent-soft/50"
            >
              <span className="flex min-w-0 items-center gap-2">
                <AssetIcon assetId={slice.id as PaletteKey} size={16} />
                <span className="min-w-0 truncate text-[11px] leading-[1.15] font-medium tracking-tight text-ink">
                  {slice.label}
                </span>
              </span>
              <span className="truncate text-[10px] leading-[1.15] text-ink-muted" title={slice.location || undefined}>
                {slice.location || "—"}
              </span>
              <span className="numeric text-end text-[11px] text-ink-muted">
                {formatNumber(slice.percentage, { digits: 1 })}%
              </span>
              <span className="numeric text-end whitespace-nowrap text-[11px] font-semibold tracking-tight text-ink">
                {money(slice.value)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
