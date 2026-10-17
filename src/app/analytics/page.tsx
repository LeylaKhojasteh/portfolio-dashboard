"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { formatDay, formatNumber } from "@/lib/format";
import {
  getAnalytics,
  type AnalyticsApiResponse,
} from "@/lib/api-client/analytics";
import type { TransactionType } from "@/types";

function AnalyticsPageContent() {
  const t = useTranslate();
  const { locale, numericIntl } = useLocale();

  const [data, setData] = useState<AnalyticsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAnalytics(selectedId, locale)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load analytics");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [locale, selectedId, attempt]);

  if (portfoliosLoading || (selectedId !== null && loading)) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-line bg-surface px-4 py-10 text-[11px] text-ink-muted">
        {"Loading..."}
      </div>
    );
  }

  if (listErrorKind !== null) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-10 text-[11px] text-negative">
        {listError ?? t("portfolio.loadError")}
        <button
          type="button"
          onClick={() => void refreshPortfolios()}
          className="rounded border border-line bg-surface-sunken px-2.5 py-1 text-[10.5px] font-semibold text-ink"
        >
          {t("portfolio.retry")}
        </button>
      </div>
    );
  }

  if (selectedId === null) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-line bg-surface px-4 py-10 text-[11px] text-ink-muted">
        {t("portfolio.createFirst")}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-10 text-[11px] text-negative">
        {error ?? "No data"}
        <button
          type="button"
          onClick={() => setAttempt((value) => value + 1)}
          className="rounded border border-line bg-surface-sunken px-2.5 py-1 text-[10.5px] font-semibold text-ink"
        >
          {t("portfolio.retry")}
        </button>
      </div>
    );
  }

  const allocation = data.allocation;
  const recentActivity = data.recentActivity;
  const marketOverview = data.marketOverview;

  return (
    <div className="grid grid-cols-1 gap-3">
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-[13px] font-semibold tracking-tight text-ink">{t("allocation.title")}</h2>
        <div className="space-y-2">
          {allocation.map((item) => (
            <div key={item.assetId} className="flex items-center justify-between">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="truncate text-[11px] font-medium text-ink">{item.label}</span>
                <span className="truncate text-[10px] text-ink-faint">{item.location || "—"}</span>
              </span>
              <span className="numeric text-[11px] font-medium text-ink">
                {formatNumber(item.percentage, { digits: 1 })}%
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-[13px] font-semibold tracking-tight text-ink">{t("activity.title")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line-soft">
                <th scope="col" className="th-eyebrow px-2 py-1 text-start">
                  {t("activity.colAsset")}
                </th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-start">
                  {t("activity.colLocation")}
                </th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-start">
                  {t("activity.colDate")}
                </th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-start">
                  {t("activity.colType")}
                </th>
              </tr>
            </thead>
            <tbody>
              {recentActivity.map((tx) => (
                <tr key={tx.id} className="border-b border-line-soft last:border-b-0">
                  <td className="px-2 py-1.5 text-[11px] font-medium text-ink">{tx.assetDisplayName}</td>
                  <td className="px-2 py-1.5 text-[11px] text-ink-muted">{tx.location || "—"}</td>
                  <td className="numeric px-2 py-1.5 text-[11px] text-ink-muted">
                    {formatDay(tx.date, numericIntl)}
                  </td>
                  <td className="px-2 py-1.5 text-[11px] text-ink-muted">
                    {t(`activity.types.${tx.type as TransactionType}`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-[13px] font-semibold tracking-tight text-ink">Market Overview</h2>
        {marketOverview ? (
          <div className="grid grid-cols-3 gap-4">
            <div>
              <span className="text-[10px] text-ink-faint">USD/TOMAN</span>
              <p className="numeric text-[12px] font-semibold text-ink">
                {marketOverview.usdToToman === null ? "—" : formatNumber(marketOverview.usdToToman)}
              </p>
              {marketOverview.usdToToman !== null ? (
                <span className="text-[9px] text-ink-faint">
                  {marketOverview.usdToTomanStale ? "stale" : "live"}
                </span>
              ) : null}
            </div>
            <div>
              <span className="text-[10px] text-ink-faint">BTC/USD</span>
              <p className="numeric text-[12px] font-semibold text-ink">
                {marketOverview.btcToUsd === null ? "—" : formatNumber(marketOverview.btcToUsd)}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-ink-faint">GOLD/TOMAN</span>
              <p className="numeric text-[12px] font-semibold text-ink">
                {marketOverview.gold18ToToman === null ? "—" : formatNumber(marketOverview.gold18ToToman)}
              </p>
              <span className="text-[9px] text-ink-faint">recorded</span>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-ink-muted">No market data available</p>
        )}
      </section>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <DashboardShell>
      <AnalyticsPageContent />
    </DashboardShell>
  );
}
