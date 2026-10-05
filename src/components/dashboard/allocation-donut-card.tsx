"use client";

import type { PaletteKey } from "@/lib/chart-theme";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { formatMoney, formatNumber, toToman } from "@/lib/format";
import { AllocationDonutChart } from "@/components/charts/allocation-donut-chart";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { getAnalytics, type AllocationSliceApiDto as Slice } from "@/lib/api-client/analytics";

/** Row 2 right — donut of weights plus a colour-matched, column-aligned legend. */
export function AllocationDonutCard() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency } = useDashboardPreferences();
  const money = (usd: number) =>
    formatMoney(currency === "USD" ? usd : toToman(usd), currency, { compact: currency === "TOMAN" });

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
        <CardHeader title={t("donut.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          {"Loading..."}
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full">
        <CardHeader title={t("donut.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-negative">
          {error}
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader title={t("donut.title")} />

      <div className="px-4">
        <AllocationDonutChart data={slices} currency={currency} />
      </div>

      <div className="mt-auto">
        <div className="grid grid-cols-[1fr_48px_76px] items-center gap-2 border-t border-line-soft px-4 py-1">
          <span className="th-eyebrow">{t("donut.colAsset")}</span>
          <span className="th-eyebrow text-end">{t("donut.colWeight")}</span>
          <span className="th-eyebrow text-end">{t("donut.colValue")}</span>
        </div>
        <ul className="divide-y divide-line-soft">
          {slices.map((slice) => (
            <li
              key={slice.assetId}
              title={slice.location ? `${slice.label} · ${slice.location}` : slice.label}
              className="grid grid-cols-[1fr_48px_76px] items-center gap-2 px-4 py-1 transition-colors hover:bg-accent-soft/50"
            >
              <span className="flex min-w-0 items-center gap-2">
                <AssetIcon assetId={slice.id as PaletteKey} size={16} />
                <span className="min-w-0">
                  <span className="block truncate text-[11px] leading-[1.15] font-medium tracking-tight text-ink">
                    {slice.label}
                  </span>
                  <span className="block truncate text-[9px] leading-[1.15] text-ink-faint">
                    {slice.location || "—"}
                  </span>
                </span>
              </span>
              <span className="numeric text-end text-[11px] text-ink-muted">
                {formatNumber(slice.percentage, { digits: 1 })}%
              </span>
              <span className="numeric text-end text-[11px] font-semibold tracking-tight text-ink">
                {money(slice.value)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
