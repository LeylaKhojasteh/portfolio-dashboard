"use client";

import { formatMoney, toToman } from "@/lib/format";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { useTranslate } from "@/components/layout/locale-provider";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { getAssets, type AssetApiDto } from "@/lib/api-client/assets";
import type { PaletteKey } from "@/lib/chart-theme";

interface AssetRow extends AssetApiDto {
  paletteKey: PaletteKey;
}

/** Row 3 centre — every holding with its native (quoted) currency. */
export function AssetsCard() {
  const t = useTranslate();
  const { currency } = useDashboardPreferences();
  const money = (usd: number) =>
    formatMoney(currency === "USD" ? usd : toToman(usd), currency, { compact: currency === "TOMAN" });

  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getAssets()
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
  }, []);

  if (loading) {
    return (
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("assets.title")} divided />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          {"Loading..."}
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("assets.title")} divided />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-negative">
          {error}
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
              <span className="numeric mt-0.5 block truncate text-[10.5px] leading-tight text-ink-faint">
                {asset.quantity?.toLocaleString("en-US") ?? "—"} {asset.symbol}
              </span>
            </span>
            <span className="shrink-0 text-end">
              <span className="numeric block text-[13px] leading-tight font-semibold tracking-tight text-ink">
                {money(asset.value)}
              </span>
              <span className="mt-1 flex items-center justify-end">
                {asset.change24h !== null ? (
                  <span className={asset.change24h >= 0 ? "text-positive" : "text-negative"}>
                    {asset.change24h >= 0 ? "+" : ""}{asset.change24h.toFixed(2)}%
                  </span>
                ) : (
                  <span className="text-ink-faint">—</span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {/* Tablet and up: the full ledger with native-currency detail. */}
      <div className="hidden flex-1 overflow-x-auto sm:block">
        <table className="w-full min-w-[400px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line bg-surface-sunken/60">
              <th scope="col" className="th-eyebrow w-[38%] px-4 py-1 text-start">
                {t("assets.colAsset")}
              </th>
              <th scope="col" className="th-eyebrow w-[13%] px-2 py-1 text-end">
                {t("assets.col24h")}
              </th>
              <th scope="col" className="th-eyebrow w-[24%] px-2 py-1 text-end">
                {t("assets.colCurrent")}
              </th>
              <th scope="col" className="th-eyebrow w-[25%] px-4 py-1 text-end">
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
                      <span className="min-w-0">
                        <span className="block truncate text-[11px] leading-[1.1] font-medium tracking-tight text-ink">
                          {asset.displayName}
                        </span>
                        <span className="numeric block text-[9px] leading-[1.15] whitespace-nowrap text-ink-faint">
                          {asset.quantity?.toLocaleString("en-US") ?? "—"} {asset.symbol} @{" "}
                          {asset.price !== null ? formatMoney(asset.price, asset.nativeCurrency, {
                            compact: false,
                          }) : "—"}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="px-2 py-[3px] text-end">
                    {asset.change24h !== null ? (
                      <span className={asset.change24h >= 0 ? "text-positive" : "text-negative"}>
                        {asset.change24h >= 0 ? "+" : ""}{asset.change24h.toFixed(2)}%
                      </span>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                  </td>
                  <td className="numeric px-2 py-[3px] text-end text-[11px] font-semibold tracking-tight whitespace-nowrap text-ink">
                    {money(asset.value)}
                  </td>
                  <td className="px-4 py-[3px] text-end whitespace-nowrap">
                    <span className="inline-flex items-baseline gap-1.5">
                      <span className="numeric text-[10.5px] font-medium text-ink-soft">
                        {formatMoney(asset.nativeValue, asset.nativeCurrency)}
                      </span>
                      <span className="text-[9px] font-semibold tracking-[0.06em] text-ink-faint uppercase">
                        {asset.nativeCurrency}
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
