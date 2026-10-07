"use client";

import { ArrowUpRight } from "lucide-react";
import type { TransactionType } from "@/types";
import { formatDay, formatMoneyOrDash, formatQuantity } from "@/lib/format";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { getTransactions, type TransactionApiDto } from "@/lib/api-client/transactions";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { PortfolioEmptyNotice, RetryNotice } from "@/components/dashboard/portfolio-state";

const TYPE_TONES: Record<TransactionType, BadgeTone> = {
  BUY: "blue",
  SELL: "indigo",
  TRANSFER: "amber",
  DEPOSIT: "green",
  WITHDRAW: "red",
};

/*
 * Row-2 height is set by the 14-row Assets table (≈502px). At the 31px row
 * height the activity ledger fits exactly 14 rows (14 × 31 + header ≈ 493px);
 * a 15th row would stretch the whole row and resize every card in it.
 */
const PREVIEW_COUNT = 14;

const COLUMN_HEADERS = [
  { key: "activity.colAsset", className: "w-[26%] px-3 text-start" },
  { key: "activity.colLocation", className: "w-[17%] px-2 text-start" },
  { key: "activity.colDate", className: "w-[19%] px-2 text-start" },
  { key: "activity.colType", className: "w-[18%] px-2 text-start" },
  { key: "activity.colAmount", className: "w-[20%] px-3 text-end" },
] as const;

/** Compact ledger preview — Asset | Location | Date | Type | Amount. */
export function TransactionsCard() {
  const t = useTranslate();
  const { locale, numericIntl } = useLocale();

  const [rows, setRows] = useState<TransactionApiDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    getTransactions(selectedId, { limit: PREVIEW_COUNT, language: locale })
      .then((data) => {
        if (!cancelled) {
          setRows(data.slice(0, PREVIEW_COUNT));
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
  }, [locale, selectedId, attempt]);

  if (portfoliosLoading || (selectedId !== null && loading)) {
    return (
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("activity.title")} />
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
        <CardHeader title={t("activity.title")} />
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

  if (rows.length === 0) {
    return (
      <Card className="h-full overflow-hidden">
        <CardHeader title={t("activity.title")} />
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
          {"No data"}
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full overflow-hidden">
      <CardHeader
        title={t("activity.title")}
        action={
          <button
            type="button"
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink-soft transition-[color,border-color,transform] hover:border-line-strong hover:text-ink active:scale-[0.98]"
          >
            {t("activity.all")}
            <ArrowUpRight className="size-3" strokeWidth={2} />
          </button>
        }
      />

      {/* Phone: asset and location stack on their own lines. */}
      <ul className="-mt-1 flex-1 divide-y divide-line-soft sm:hidden">
        {rows.map((transaction) => (
          <li key={transaction.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] leading-tight font-medium tracking-tight text-ink">
                {transaction.assetDisplayName}
              </span>
              <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-ink-faint">
                {transaction.location || "—"} · {formatDay(transaction.date, numericIntl)} ·{" "}
                {transaction.amount !== null ? formatQuantity(transaction.amount) : "—"}
              </span>
            </span>
            <span className="shrink-0 text-end">
              <span className="numeric block text-[13px] leading-tight font-semibold tracking-tight text-ink">
                {formatMoneyOrDash(transaction.value, transaction.valueCurrency)}
              </span>
              <span className="mt-1 flex justify-end">
                <Badge tone={TYPE_TONES[transaction.type]}>
                  {t(`activity.types.${transaction.type}`)}
                </Badge>
              </span>
            </span>
          </li>
        ))}
      </ul>

      {/* Tablet and up: the five-column ledger. */}
      <div className="-mt-1 hidden flex-1 overflow-x-auto sm:block">
        <table className="w-full min-w-[340px] border-collapse">
          <thead>
            <tr className="border-y border-line bg-surface-sunken/60">
              {COLUMN_HEADERS.map((column) => (
                <th key={column.key} scope="col" className={`th-eyebrow py-1 ${column.className}`}>
                  {t(column.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((transaction) => (
              <tr
                key={transaction.id}
                className="border-b border-line-soft transition-colors last:border-b-0 hover:bg-accent-soft/50"
              >
                <td className="px-3 py-[3px]">
                  <span className="block truncate text-[11px] leading-[1.1] font-medium tracking-tight text-ink">
                    {transaction.assetDisplayName}
                  </span>
                </td>

                <td
                  className="truncate px-2 py-[3px] text-[10.5px] leading-[1.1] whitespace-nowrap text-ink-muted"
                  title={transaction.location || undefined}
                >
                  {transaction.location || "—"}
                </td>

                <td className="numeric px-2 py-[3px] text-[10.5px] leading-[1.1] whitespace-nowrap text-ink-muted">
                  {formatDay(transaction.date, numericIntl)}
                </td>

                <td className="px-2 py-[3px]">
                  <Badge tone={TYPE_TONES[transaction.type]}>
                    {t(`activity.types.${transaction.type}`)}
                  </Badge>
                </td>

                <td className="numeric px-3 py-[3px] text-end text-[11px] font-semibold tracking-tight whitespace-nowrap text-ink">
                  {formatMoneyOrDash(transaction.value, transaction.valueCurrency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
