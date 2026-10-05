"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { formatMoney, formatNumber, toToman } from "@/lib/format";
import { getAssets, type AssetApiDto } from "@/lib/api-client/assets";

function AssetsPageContent() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency } = useDashboardPreferences();
  const money = (usd: number) =>
    formatMoney(currency === "USD" ? usd : toToman(usd), currency, { compact: currency === "TOMAN" });

  const [assets, setAssets] = useState<AssetApiDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAssets(locale)
      .then((data) => {
        if (!cancelled) {
          setAssets(data);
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
  }, [locale]);

  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="border-b border-line px-4 py-2">
        <h2 className="text-[13px] font-semibold tracking-tight text-ink">{t("assets.title")}</h2>
      </div>
      {loading ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">
          {"Loading..."}
        </div>
      ) : error ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-negative">{error}</div>
      ) : assets.length === 0 ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">
          {"No data"}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow w-[30%] px-4 py-1 text-start">
                  {t("assets.colAsset")}
                </th>
                <th scope="col" className="th-eyebrow w-[20%] px-2 py-1 text-start">
                  {t("assets.colLocation")}
                </th>
                <th scope="col" className="th-eyebrow w-[25%] px-2 py-1 text-end">
                  {t("assets.colCurrent")}
                </th>
                <th scope="col" className="th-eyebrow w-[25%] px-4 py-1 text-end">
                  {t("assets.colNative")}
                </th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.id} className="border-b border-line-soft last:border-b-0">
                  <td className="px-4 py-2 text-[11px] font-medium text-ink">{asset.displayName}</td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">{asset.location || "—"}</td>
                  <td className="numeric px-2 py-2 text-end text-[11px] font-semibold text-ink">
                    {money(asset.value)}
                    <span className="block text-[9px] font-normal text-ink-faint">
                      {formatNumber(asset.allocation, { digits: 1 })}%
                    </span>
                  </td>
                  <td className="numeric px-4 py-2 text-end text-[11px] text-ink-muted">
                    {formatMoney(asset.nativeValue, asset.nativeCurrency, { compact: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AssetsPage() {
  return (
    <DashboardShell>
      <AssetsPageContent />
    </DashboardShell>
  );
}
