"use client";

import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { AllocationBarChart } from "@/components/charts/allocation-bar-chart";
import { AllocationStackBar } from "@/components/charts/allocation-stack-bar";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { getAnalytics, type AllocationSliceApiDto as Slice } from "@/lib/api-client/analytics";
import { PortfolioEmptyNotice, RetryNotice } from "@/components/dashboard/portfolio-state";

/** Row 3 left — stacked share strip above the ranked horizontal bars. */
export function AllocationCard() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency } = useDashboardPreferences();
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  const [slices, setSlices] = useState<Slice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAnalytics(selectedId, locale)
      .then((data) => {
        if (!cancelled) {
          setSlices(data.allocation);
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
        <CardHeader title={t("allocation.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          Loading...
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
        <CardHeader title={t("allocation.title")} />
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
      <CardHeader title={t("allocation.title")} />

      <div className="px-3 pt-1 pb-2">
        <AllocationStackBar slices={slices} currency={currency} />
      </div>

      <div className="flex-1 px-2 pb-1">
        <AllocationBarChart data={slices} currency={currency} />
      </div>
    </Card>
  );
}
