"use client";

import { useEffect, useState } from "react";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { useLiveQuotes } from "@/lib/use-live-quotes";
import { useLiveFx } from "@/lib/use-live-fx";
import { useTranslate } from "@/components/layout/locale-provider";
import { DATE_RANGE_OPTIONS } from "@/lib/constants";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { PortfolioEmptyNotice, RetryNotice } from "@/components/dashboard/portfolio-state";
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
  const {
    selectedId,
    loading: portfoliosLoading,
    error: listError,
    errorKind: listErrorKind,
    refresh: refreshPortfolios,
  } = usePortfolio();
  const t = useTranslate();
  // BTC live unit price (CoinGecko), shared with the Assets page via one poller.
  const live = useLiveQuotes(["bitcoin"]);
  const btcQuote = live.quotes["bitcoin"];
  // Current USD→Toman rate (Tabdeal USDT/Toman), shared via one poller.
  const fx = useLiveFx();
  const [cards, setCards] = useState<KpiCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (selectedId === null) return;

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getPerformance(selectedId)
      .then((data) => {
        if (!cancelled) {
          const suffix = currency === "USD" ? "$" : "T";
          const valuePrefix = currency === "USD" ? "$" : "";
          const valueSuffix = currency === "USD" ? "" : " تومان";
          const usdValue = data.kpiCards.portfolioValueUsd;
          const tomanValue = data.kpiCards.portfolioValueToman;
          const primaryValue = currency === "USD" ? usdValue : tomanValue;
          const primaryComplete = currency === "USD" ? data.kpiCards.usdComplete : data.kpiCards.tomanComplete;
          const built: KpiCardData[] = [
            {
              id: "portfolio-value",
              titleKey: "kpi.portfolioValue",
              prefix: valuePrefix,
              suffix: valueSuffix,
              value: primaryValue ?? 0,
              displayValue: primaryValue === null ? "—" : undefined,
              precision: 0,
              fullValue: currency === "TOMAN",
              // No reliable previous value is available: the trend stays unknown.
              trend: null,
              trendLabel: primaryComplete ? trendLabel() : { kind: "partialCoverage" },
              sparkline: data.portfolio.map((p) => p.portfolioValue),
              accent: "positive",
            },
            {
              id: "portfolio-value-toman",
              titleKey: "kpi.portfolioValueToman",
              prefix: "",
              suffix: " تومان",
              value: tomanValue ?? 0,
              displayValue: tomanValue === null ? "—" : undefined,
              precision: 0,
              fullValue: true,
              trend: null,
              trendLabel: data.kpiCards.tomanComplete ? trendLabel() : { kind: "partialCoverage" },
              sparkline: data.portfolio.map((p) => p.portfolioValue),
              accent: "positive",
            },
            {
              id: "monthly-growth",
              titleKey: "kpi.monthlyGrowth",
              suffix: "%",
              value: data.kpiCards.monthlyGrowth ?? 0,
              displayValue: data.kpiCards.monthlyGrowth === null ? "—" : undefined,
              precision: 2,
              trend: null,
              trendLabel: { kind: "vsPreviousMonth" },
              sparkline: [],
              accent: data.kpiCards.monthlyGrowth !== null ? trendAccent(data.kpiCards.monthlyGrowth) : "neutral",
            },
            {
              id: "monthly-pnl",
              titleKey: "kpi.monthlyPnl",
              prefix: suffix,
              value: data.kpiCards.monthlyPnl ?? 0,
              displayValue: data.kpiCards.monthlyPnl === null ? "—" : undefined,
              precision: 0,
              // Monthly Growth must not stand in as the PnL trend without a contract.
              trend: null,
              trendLabel: { kind: "lastDays", days: 30 },
              sparkline: [],
              accent: data.kpiCards.monthlyPnl !== null ? trendAccent(data.kpiCards.monthlyPnl) : "neutral",
            },
            {
              id: "usd-toman-rate",
              titleKey: "kpi.usdTomanRate",
              suffix: " تومان",
              value: data.kpiCards.usdTomanRate ?? 0,
              displayValue: data.kpiCards.usdTomanRate === null ? "—" : undefined,
              precision: 0,
              trend: null,
              trendLabel: { kind: "lastDays", days: 30 },
              sparkline: data.rates,
              accent: "neutral",
            },
            {
              id: "bitcoin-price",
              titleKey: "kpi.bitcoinPrice",
              prefix: "$",
              value: 0,
              displayValue: "—",
              precision: 2,
              trend: null,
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
  }, [currency, selectedId, attempt]);

  const rangeLabelKey = DATE_RANGE_OPTIONS.find((option) => option.value === dateRange)?.labelKey;
  const rangeLabel = rangeLabelKey ? t(rangeLabelKey) : "";

  if (portfoliosLoading || (selectedId !== null && loading)) {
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

  if (listErrorKind !== null) {
    return (
      <RetryNotice
        message={listError ?? t("portfolio.loadError")}
        onRetry={() => void refreshPortfolios()}
      />
    );
  }

  if (selectedId === null) {
    return <PortfolioEmptyNotice />;
  }

  if (error) {
    return <RetryNotice message={error} onRetry={() => setAttempt((value) => value + 1)} />;
  }

  // Live BTC unit price overrides the recorded placeholder at render time, so a
  // quote tick never re-fetches performance data. The visible subtitle is a
  // simple status (freshness from metadata); timestamps stay internal.
  const btcNote = btcQuote
    ? btcQuote.stale
      ? t("quote.statusStale")
      : t("quote.live")
    : t("quote.statusUnavailable");
  const fxStatus = fx
    ? fx.stale
      ? t("quote.statusStale")
      : fx.available
        ? t("quote.live")
        : t("quote.statusUnavailable")
    : undefined;
  const displayCards = cards.map((card) => {
    if (card.id === "bitcoin-price") {
      return {
        ...card,
        value: btcQuote?.price ?? 0,
        displayValue: btcQuote ? undefined : "—",
        note: btcNote,
      };
    }
    if (card.id === "usd-toman-rate") {
      // Value comes from the shared server snapshot (already the live rate);
      // the client only adds the Live/Stale/Unavailable status.
      return {
        ...card,
        displayValue: card.value ? undefined : "—",
        note: fxStatus,
      };
    }
    return card;
  });

  return (
    <div className="-mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-6">
      {displayCards.map((card) => (
        <div key={card.id} className="min-w-[224px] shrink-0 snap-start sm:min-w-0 sm:shrink">
          <KpiCard card={card} rangeLabel={rangeLabel} className="h-full" />
        </div>
      ))}
    </div>
  );
}
