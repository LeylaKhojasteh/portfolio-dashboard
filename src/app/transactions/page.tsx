"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { useDashboardPreferences } from "@/components/layout/dashboard-preferences";
import { formatDay, formatMoney, toToman } from "@/lib/format";
import { getTransactions, type TransactionApiDto } from "@/lib/api-client/transactions";
import type { TransactionType } from "@/types";

const PAGE_LIMIT = 50;

function TransactionsPageContent() {
  const t = useTranslate();
  const { locale, numericIntl } = useLocale();
  const { currency } = useDashboardPreferences();
  const money = (usd: number) =>
    formatMoney(currency === "USD" ? usd : toToman(usd), currency, { compact: currency === "TOMAN" });

  const [rows, setRows] = useState<TransactionApiDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getTransactions(PAGE_LIMIT, undefined, locale)
      .then((data) => {
        if (!cancelled) {
          setRows(data.slice(0, PAGE_LIMIT));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load transactions");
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
        <h2 className="text-[13px] font-semibold tracking-tight text-ink">{t("activity.title")}</h2>
      </div>
      {loading ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">
          {"Loading..."}
        </div>
      ) : error ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-negative">{error}</div>
      ) : rows.length === 0 ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">
          {"No data"}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow w-[24%] px-4 py-1 text-start">
                  {t("activity.colAsset")}
                </th>
                <th scope="col" className="th-eyebrow w-[18%] px-2 py-1 text-start">
                  {t("activity.colLocation")}
                </th>
                <th scope="col" className="th-eyebrow w-[18%] px-2 py-1 text-start">
                  {t("activity.colDate")}
                </th>
                <th scope="col" className="th-eyebrow w-[18%] px-2 py-1 text-start">
                  {t("activity.colType")}
                </th>
                <th scope="col" className="th-eyebrow w-[22%] px-4 py-1 text-end">
                  {t("activity.colAmount")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => (
                <tr key={tx.id} className="border-b border-line-soft last:border-b-0">
                  <td className="px-4 py-2 text-[11px] font-medium text-ink">{tx.assetDisplayName}</td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">{tx.location || "—"}</td>
                  <td className="numeric px-2 py-2 text-[11px] text-ink-muted">
                    {formatDay(tx.date, numericIntl)}
                  </td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">
                    {t(`activity.types.${tx.type as TransactionType}`)}
                  </td>
                  <td className="numeric px-4 py-2 text-end text-[11px] font-semibold text-ink">
                    {money(tx.value)}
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

export default function TransactionsPage() {
  return (
    <DashboardShell>
      <TransactionsPageContent />
    </DashboardShell>
  );
}
