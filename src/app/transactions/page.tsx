"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { formatDay, formatMoneyOrDash } from "@/lib/format";
import {
  deleteTransaction,
  getTransactions,
  type TransactionApiDto,
} from "@/lib/api-client/transactions";
import { getAssets } from "@/lib/api-client/assets";
import { ApiClientError } from "@/lib/api-client/error";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { Card } from "@/components/ui/card";
import type { TransactionType } from "@/types";

const PAGE_LIMIT = 50;
const TYPE_FILTERS = ["BUY", "SELL", "DEPOSIT", "WITHDRAW", "TRANSFER"] as const;

function TransactionsPageContent() {
  const t = useTranslate();
  const { locale, numericIntl } = useLocale();
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  const [rows, setRows] = useState<TransactionApiDto[]>([]);
  const [assets, setAssets] = useState<{ id: number; displayName: string }[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionApiDto | null>(null);
  const [deleting, setDeleting] = useState<TransactionApiDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);

    Promise.all([
      getTransactions(selectedId, { limit: PAGE_LIMIT, type: filter || undefined, language: locale }),
      getAssets(selectedId, locale),
    ])
      .then(([txRows, assetRows]) => {
        if (cancelled) return;
        setRows(txRows);
        setAssets(assetRows.map((a) => ({ id: a.id, displayName: a.displayName })));
        setLoading(false);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiClientError ? caught.message : "Failed to load transactions");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [locale, selectedId, attempt, filter]);

  function afterMutation(msg: string) {
    setMessage(msg);
    setFormOpen(false);
    setEditing(null);
    setAttempt((value) => value + 1);
  }

  async function confirmDelete() {
    if (!deleting || selectedId === null || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteTransaction(selectedId, deleting.id);
      setDeleting(null);
      afterMutation(t("tx.deleted"));
    } catch (caught) {
      setDeleteError(caught instanceof ApiClientError ? caught.message : t("auth.genericError"));
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <h2 className="text-[13px] font-semibold tracking-tight text-ink">{t("activity.title")}</h2>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-[10.5px] text-ink-muted">
            <span>{t("tx.type")}</span>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-md border border-line bg-surface-sunken px-2 py-1 text-[11px] text-ink outline-none focus:border-accent-line"
            >
              <option value="">{t("tx.filterAll")}</option>
              {TYPE_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {t(`activity.types.${value}` as never)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            disabled={selectedId === null || assets.length === 0}
            className="rounded-md border border-accent-line bg-accent-soft px-3 py-1.5 text-[11.5px] font-semibold text-accent-deep disabled:opacity-50"
          >
            {t("tx.new")}
          </button>
        </div>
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
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">{t("tx.noAssets")}</div>
      ) : rows.length === 0 ? (
        <div className="flex items-center justify-center px-4 py-10 text-[11px] text-ink-muted">{"No data"}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow w-[22%] px-4 py-1 text-start">{t("activity.colAsset")}</th>
                <th scope="col" className="th-eyebrow w-[14%] px-2 py-1 text-start">{t("activity.colLocation")}</th>
                <th scope="col" className="th-eyebrow w-[14%] px-2 py-1 text-start">{t("activity.colDate")}</th>
                <th scope="col" className="th-eyebrow w-[14%] px-2 py-1 text-start">{t("activity.colType")}</th>
                <th scope="col" className="th-eyebrow w-[18%] px-4 py-1 text-end">{t("activity.colAmount")}</th>
                <th scope="col" className="th-eyebrow w-[18%] px-4 py-1 text-end">{t("tx.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => (
                <tr key={tx.id} className="border-b border-line-soft last:border-b-0">
                  <td className="px-4 py-2 text-[11px] font-medium text-ink">{tx.assetDisplayName}</td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">{tx.location || "—"}</td>
                  <td className="numeric px-2 py-2 text-[11px] text-ink-muted">{formatDay(tx.date, numericIntl)}</td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">{t(`activity.types.${tx.type as TransactionType}`)}</td>
                  <td className="numeric px-4 py-2 text-end text-[11px] font-semibold text-ink">
                    {formatMoneyOrDash(tx.value, tx.valueCurrency)}
                  </td>
                  <td className="px-4 py-2 text-end">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(tx);
                          setFormOpen(true);
                        }}
                        className="rounded border border-line px-2 py-0.5 text-[10.5px] font-semibold text-ink-muted hover:text-ink"
                      >
                        {t("tx.editAction")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleting(tx);
                        }}
                        className="rounded border border-negative-line px-2 py-0.5 text-[10.5px] font-semibold text-negative"
                      >
                        {t("tx.deleteAction")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && selectedId !== null ? (
        <TransactionForm
          portfolioId={selectedId}
          assets={assets}
          initial={editing}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSaved={afterMutation}
        />
      ) : null}

      {deleting ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/30 p-4" role="dialog" aria-modal="true">
          <Card className="w-full max-w-sm gap-0 p-5">
            <h2 className="text-[14px] font-semibold tracking-tight text-ink">{t("tx.deleteTitle")}</h2>
            <p className="mt-2 text-[11.5px] text-ink-muted">{t("tx.deleteBody")}</p>
            {deleteError ? <p className="mt-2 text-[11px] text-negative">{deleteError}</p> : null}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                disabled={deleteBusy}
                className="rounded-md border border-line bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink-muted disabled:opacity-60"
              >
                {t("tx.cancel")}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleteBusy}
                className="rounded-md border border-negative-line bg-negative-soft px-3 py-1.5 text-[11.5px] font-semibold text-negative disabled:opacity-60"
              >
                {deleteBusy ? t("tx.deleting") : t("tx.confirmDelete")}
              </button>
            </div>
          </Card>
        </div>
      ) : null}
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
