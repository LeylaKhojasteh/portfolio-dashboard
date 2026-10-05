"use client";

import { useEffect, useState } from "react";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { useTranslate } from "@/components/layout/locale-provider";
import { DATE_RANGE_OPTIONS } from "@/lib/constants";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { getPerformance } from "@/lib/api-client/performance";
import type { KpiAccent, KpiCardData, KpiTrendLabel } from "@/types";

function trendAccent(trend: number): KpiAccent {
  return trend >= 0 ? "positive" : "negative";
}

function trendLabel(): KpiTrendLabel {
  return { kind: "vsPreviousRange" };
}

/** Row 1 — six headline metrics that react to the toolbar currency and range. */
export function KpiGrid() {
  const { currency, dateRange } = useDashboardPreferences();
  const t = useTranslate();
  const [cards, setCards] = useState<KpiCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getPerformance()
      .then((data) => {
        if (!cancelled) {
          const suffix = currency === "USD" ? "$" : "₮";
          const built: KpiCardData[] = [
            {
              id: "portfolio-value",
              titleKey: "kpi.portfolioValue",
              prefix: suffix,
              value: currency === "USD" ? data.kpiCards.portfolioValueUsd : data.kpiCards.portfolioValueToman,
               precision: 0,
               trend: 0,
               trendLabel: trendLabel(),
               sparkline: data.portfolio.map((p) => p.value),
               accent: trendAccent(0),
             },
             {
               id: "portfolio-value-toman",
               titleKey: "kpi.portfolioValueToman",
               prefix: "₮",
               value: data.kpiCards.portfolioValueToman,
               precision: 0,
               trend: 0,
               trendLabel: trendLabel(),
              sparkline: data.portfolio.map((p) => p.value),
              accent: trendAccent(0),
            },
            {
              id: "monthly-growth",
              titleKey: "kpi.monthlyGrowth",
              suffix: "%",
              value: data.kpiCards.monthlyGrowth ?? 0,
              precision: 2,
              trend: 0,
              trendLabel: { kind: "vsPreviousMonth" },
              sparkline: [],
              accent: data.kpiCards.monthlyGrowth !== null ? trendAccent(data.kpiCards.monthlyGrowth) : "neutral",
            },
            {
              id: "monthly-pnl",
              titleKey: "kpi.monthlyPnl",
              prefix: suffix,
              value: data.kpiCards.monthlyPnl ?? 0,
              precision: 0,
              trend: data.kpiCards.monthlyGrowth ?? 0,
              trendLabel: { kind: "lastDays", days: 30 },
              sparkline: [],
              accent: data.kpiCards.monthlyPnl !== null ? trendAccent(data.kpiCards.monthlyPnl) : "neutral",
            },
            {
              id: "usd-toman-rate",
              titleKey: "kpi.usdTomanRate",
              suffix: " TOMAN",
              value: data.kpiCards.usdTomanRate,
              precision: 0,
              trend: 0,
              trendLabel: { kind: "lastDays", days: 30 },
              sparkline: data.rates,
              accent: "neutral",
            },
            {
              id: "bitcoin-price",
              titleKey: "kpi.bitcoinPrice",
              prefix: "$",
              value: data.kpiCards.bitcoinPrice,
              precision: 0,
              trend: 0,
              trendLabel: { kind: "lastDays", days: 30 },
              sparkline: data.btc,
              accent: "neutral",
            },
          ];

          setCards(built);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load KPIs");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currency]);

  const rangeLabelKey = DATE_RANGE_OPTIONS.find((option) => option.value === dateRange)?.labelKey;
  const rangeLabel = rangeLabelKey ? t(rangeLabelKey) : "";

  if (loading) {
    return (
      <div className="-mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="min-w-[224px] shrink-0 snap-start sm:min-w-0 sm:shrink">
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-line bg-surface-sunken/40 px-4 py-6 text-[11px] text-ink-muted">
              {"Loading..."}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="-mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-6">
        <div className="min-w-[224px] shrink-0 snap-start sm:min-w-0 sm:shrink">
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-line bg-surface-sunken/40 px-4 py-6 text-[11px] text-negative">
            {error}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <div key={card.id} className="min-w-[224px] shrink-0 snap-start sm:min-w-0 sm:shrink">
          <KpiCard card={card} rangeLabel={rangeLabel} className="h-full" />
        </div>
      ))}
    </div>
  );
}
