"use client";

import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { AllocationBarChart } from "@/components/charts/allocation-bar-chart";
import { AllocationStackBar } from "@/components/charts/allocation-stack-bar";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { getAnalytics, type AllocationSliceApiDto as Slice } from "@/lib/api-client/analytics";

/** Row 3 left — stacked share strip above the ranked horizontal bars. */
export function AllocationCard() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency } = useDashboardPreferences();

  const [slices, setSlices] = useState<Slice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAnalytics(locale)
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
  }, [locale]);

  if (loading) {
    return (
      <Card className="h-full">
        <CardHeader title={t("allocation.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          Loading...
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full">
        <CardHeader title={t("allocation.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-negative">
          {error}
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
