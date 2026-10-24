"use client";

import { formatMoneyOrDash, formatUsdInCurrency } from "@/lib/format";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useMemo, useState } from "react";
import { getAssets, type AssetApiDto } from "@/lib/api-client/assets";
import { useLiveQuotes } from "@/lib/use-live-quotes";
import { slugForAssetName } from "@/lib/quotes/instruments";
import { PortfolioEmptyNotice, RetryNotice } from "@/components/dashboard/portfolio-state";
import type { PaletteKey } from "@/lib/chart-theme";

interface AssetRow extends AssetApiDto {
  paletteKey: PaletteKey;
}

/** Row 3 centre — every holding with its native (quoted) currency. */
export function AssetsCard() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency, usdToTomanRate } = useDashboardPreferences();
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();
  const money = (usd: number | null) =>
    formatUsdInCurrency(usd, currency, usdToTomanRate, { compact: currency === "TOMAN" });

  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Same explicit mapping rules as the Assets page: an explicit Binance symbol
  // wins, otherwise only curated names resolve to a quote.
  const quoteRefs = useMemo(() => {
    const symbols = new Set<string>();
    const slugs = new Set<string>();
    for (const asset of assets) {
      if (asset.quoteSymbol) symbols.add(asset.quoteSymbol);
      else {
        const slug = slugForAssetName(asset.name);
        if (slug) slugs.add(slug);
      }
    }
    return { slugs: [...slugs].sort(), symbols: [...symbols].sort() };
  }, [assets]);
  // Shared store: the KPI and Assets page use the same poller, so the union of
  // demanded instruments is fetched once.
  const { quotes } = useLiveQuotes(quoteRefs.slugs, quoteRefs.symbols);

  function changeFor(asset: AssetRow): number | null {
    const key = asset.quoteSymbol ?? slugForAssetName(asset.name);
    const live = key ? quotes[key]?.change24h : null;
    return live ?? asset.change24h;
  }

  function renderChange(asset: AssetRow) {
    const change = changeFor(asset);
    if (change === null) return <span className="text-[11px] text-ink-faint">—</span>;
    return (
      <span className={`numeric text-[11px] leading-tight ${change >= 0 ? "text-positive" : "text-negative"}`}>
        {change >= 0 ? "+" : ""}{change.toFixed(2)}%
      </span>
    );
  }

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAssets(selectedId, locale)
      .then((data) => {
        if (!cancelled) {
          const rows: AssetRow[] = data.map((item) => ({
            ...item,
            paletteKey: item.paletteKey as PaletteKey,
          }));
          setAssets(rows);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load assets");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [locale, selectedId, attempt]);

  if (portfoliosLoading || (selectedId !== null && loading)) {
    return (
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("assets.title")} divided />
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
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("assets.title")} divided />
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

  if (assets.length === 0) {
    return (
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("assets.title")} divided />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          {"No data"}
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full overflow-hidden">
      <CardHeader title={t("assets.title")} divided />

      {/* Phone: a scannable list. No horizontal scrolling, no shrink-to-read. */}
      <ul className="flex-1 divide-y divide-line-soft sm:hidden">
        {assets.map((asset) => (
          <li key={asset.id} className="flex items-center gap-3 px-4 py-2.5">
            <AssetIcon assetId={asset.paletteKey} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] leading-tight font-medium tracking-tight text-ink">
                {asset.displayName}
              </span>
              <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-ink-faint">
                {asset.location || "—"}
              </span>
            </span>
            <span className="shrink-0 text-end">
              <span className="numeric block text-[13px] leading-tight font-semibold tracking-tight text-ink">
                {money(asset.value)}
              </span>
              <span className="mt-1 flex items-center justify-end">
                {renderChange(asset)}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {/* Tablet and up: the full ledger with a dedicated location column. */}
      <div className="hidden flex-1 overflow-x-auto sm:block">
        <table className="w-full min-w-[400px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line bg-surface-sunken/60">
              <th scope="col" className="th-eyebrow w-[27%] px-4 py-1 text-start">
                {t("assets.colAsset")}
              </th>
              <th scope="col" className="th-eyebrow w-[16%] px-2 py-1 text-start">
                {t("assets.colLocation")}
              </th>
              <th scope="col" className="th-eyebrow w-[16%] px-2 py-1 text-end">
                {t("assets.col24h")}
              </th>
              <th scope="col" className="th-eyebrow w-[20%] px-2 py-1 text-end">
                {t("assets.colCurrent")}
              </th>
              <th scope="col" className="th-eyebrow w-[21%] px-4 py-1 text-end">
                {t("assets.colNative")}
              </th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => (
              <tr
                key={asset.id}
                className="border-b border-line-soft transition-colors last:border-b-0 hover:bg-accent-soft/50"
              >
                <td className="px-4 py-[3px]">
                  <span className="flex items-center gap-2">
                    <AssetIcon assetId={asset.paletteKey} size={22} />
                    <span className="block truncate text-[11px] font-medium tracking-tight text-ink">
                      {asset.displayName}
                    </span>
                  </span>
                </td>
                <td className="truncate px-2 py-[3px] text-[11px] text-ink-muted" title={asset.location || undefined}>
                  {asset.location || "—"}
                </td>
                <td className="px-2 py-[3px] text-end">{renderChange(asset)}</td>
                <td className="numeric px-2 py-[3px] text-end text-[11px] font-semibold tracking-tight whitespace-nowrap text-ink">
                  {money(asset.value)}
                </td>
                <td className="px-4 py-[3px] text-end whitespace-nowrap">
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="numeric text-[10.5px] font-medium text-ink-soft">
                      {formatMoneyOrDash(asset.nativeValue, asset.nativeCurrency)}
                    </span>
                    <span className="text-[9px] font-semibold tracking-[0.06em] text-ink-faint uppercase">
                      {asset.nativeCurrency ?? "—"}
                    </span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
