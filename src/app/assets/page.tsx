"use client";

import { useEffect, useMemo, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { formatMoneyOrDash, formatNumber, formatUsdInCurrency } from "@/lib/format";
import { getAssets, type AssetApiDto } from "@/lib/api-client/assets";
import { invalidatePortfolioData } from "@/lib/api-client/request-cache";
import { useLiveQuotes } from "@/lib/use-live-quotes";
import { slugForAssetName } from "@/lib/quotes/instruments";
import { AssetForm } from "@/components/assets/asset-form";

function AssetsPageContent() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { currency, usdToTomanRate } = useDashboardPreferences();
  const money = (usd: number | null) =>
    formatUsdInCurrency(usd, currency, usdToTomanRate, { compact: currency === "TOMAN" });

  const [assets, setAssets] = useState<AssetApiDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [valuing, setValuing] = useState<AssetApiDto | null>(null);
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getAssets(selectedId, locale)
      .then((data) => {
        if (cancelled) return;
        setAssets(data);
        setLoading(false);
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

  // Explicit Binance symbols (per asset) and curated slugs derived from names.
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
  // Shared live-quote poller (one interval for the whole app; ~15s + tab-visible).
  const { quotes, failures: quoteFailures } = useLiveQuotes(quoteRefs.slugs, quoteRefs.symbols);

  function afterSave(msg: string) {
    invalidatePortfolioData();
    setMessage(msg);
    setAdding(false);
    setValuing(null);
    setAttempt((value) => value + 1);
  }

  function renderQuote(asset: AssetApiDto) {
    const key = asset.quoteSymbol ?? slugForAssetName(asset.name);
    if (!key) return <span className="text-ink-faint">—</span>;
    const quote = quotes[key];
    if (quote) {
      const when = quote.observedAt ?? quote.fetchedAt;
      return (
        <span className="font-semibold text-ink">
          {`${formatNumber(quote.price, { digits: 2 })} ${quote.currency}`}
          <span className="block text-[9px] font-normal text-ink-faint">
            {quote.stale ? `${t("quote.stale")} · ` : ""}
            {quote.observedAt ? t("quote.observed") : t("quote.fetched")} {when.slice(0, 16).replace("T", " ")}
          </span>
        </span>
      );
    }
    if (quoteFailures[key]) return <span className="text-ink-faint">{t("quote.unavailable")}</span>;
    return <span className="text-ink-faint">—</span>;
  }

  const canEdit = selectedId !== null;

  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <h2 className="text-[13px] font-semibold tracking-tight text-ink">{t("assets.title")}</h2>
        <button
          type="button"
          onClick={() => setAdding(true)}
          disabled={!canEdit}
          className="rounded-md border border-accent-line bg-accent-soft px-3 py-1.5 text-[11.5px] font-semibold text-accent-deep disabled:opacity-50"
        >
          {t("assetForm.add")}
        </button>
      </div>

      {message ? (
        <p className="border-b border-line-soft bg-accent-soft/40 px-4 py-1.5 text-[11px] text-accent-deep">{message}</p>
      ) : null}

      {portfoliosLoading || (selectedId !== null && loading) ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">{"Loading..."}</div>
      ) : listErrorKind !== null ? (
        <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-[11px] text-negative">
          {listError ?? t("portfolio.loadError")}
          <button type="button" onClick={() => void refreshPortfolios()} className="rounded border border-line bg-surface-sunken px-2.5 py-1 text-[10.5px] font-semibold text-ink">
            {t("portfolio.retry")}
          </button>
        </div>
      ) : selectedId === null ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">{t("portfolio.createFirst")}</div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-[11px] text-negative">
          {error}
          <button type="button" onClick={() => setAttempt((value) => value + 1)} className="rounded border border-line bg-surface-sunken px-2.5 py-1 text-[10.5px] font-semibold text-ink">
            {t("portfolio.retry")}
          </button>
        </div>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-[11px] text-ink-muted">
          <span>{t("assets.empty")}</span>
          <button type="button" onClick={() => setAdding(true)} className="min-h-11 rounded-md border border-accent-line bg-accent-soft px-3 text-[11.5px] font-semibold text-accent-deep">
            {t("assetForm.add")}
          </button>
        </div>
      ) : (
        <>
          {/* Phones: a readable card per asset instead of a six-column scroll. */}
          <ul className="divide-y divide-line-soft sm:hidden">
            {assets.map((asset) => (
              <li key={asset.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-ink">{asset.displayName}</p>
                    <p className="mt-0.5 truncate text-[10.5px] text-ink-faint">{asset.location || "—"}</p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="numeric text-[13px] font-semibold text-ink">{money(asset.value)}</p>
                    <p className="text-[10px] text-ink-faint">
                      {asset.allocation === null ? "—" : `${formatNumber(asset.allocation, { digits: 1 })}%`}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <div className="min-w-0 text-[10.5px] text-ink-muted">
                    <p className="numeric">
                      {formatMoneyOrDash(asset.nativeValue, asset.nativeCurrency, { compact: true })}
                    </p>
                    <p className="mt-0.5">{renderQuote(asset)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setValuing(asset)}
                    className="min-h-11 shrink-0 rounded-md border border-line px-3 text-[11.5px] font-semibold text-ink-muted transition-colors hover:text-ink"
                  >
                    {t("assetForm.openRecord")}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow w-[22%] px-4 py-1 text-start">{t("assets.colAsset")}</th>
                <th scope="col" className="th-eyebrow w-[12%] px-2 py-1 text-start">{t("assets.colLocation")}</th>
                <th scope="col" className="th-eyebrow w-[16%] px-2 py-1 text-end">{t("assets.colCurrent")}</th>
                <th scope="col" className="th-eyebrow w-[16%] px-4 py-1 text-end">{t("assets.colNative")}</th>
                <th scope="col" className="th-eyebrow w-[18%] px-4 py-1 text-end">{t("quote.unitPrice")}</th>
                <th scope="col" className="th-eyebrow w-[16%] px-4 py-1 text-end">{t("tx.actions")}</th>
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
                      {asset.allocation === null ? "—" : `${formatNumber(asset.allocation, { digits: 1 })}%`}
                    </span>
                  </td>
                  <td className="numeric px-4 py-2 text-end text-[11px] text-ink-muted">
                    {formatMoneyOrDash(asset.nativeValue, asset.nativeCurrency, { compact: true })}
                  </td>
                  <td className="numeric px-4 py-2 text-end text-[11px]">{renderQuote(asset)}</td>
                  <td className="px-4 py-2 text-end">
                    <button
                      type="button"
                      onClick={() => setValuing(asset)}
                      className="min-h-8 rounded-md border border-line px-2.5 text-[10.5px] font-semibold text-ink-muted transition-colors hover:text-ink"
                    >
                      {t("assetForm.openRecord")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {adding && selectedId !== null ? (
        <AssetForm mode="create" portfolioId={selectedId} onClose={() => setAdding(false)} onSaved={afterSave} />
      ) : null}

      {valuing && selectedId !== null ? (
        <AssetForm
          mode="valuation"
          portfolioId={selectedId}
          asset={valuing}
          onClose={() => setValuing(null)}
          onSaved={afterSave}
        />
      ) : null}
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
