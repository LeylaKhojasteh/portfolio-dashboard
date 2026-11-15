"use client";

import { Fragment, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useLocale, useTranslate } from "@/components/layout/locale-provider";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { formatNumber } from "@/lib/format";
import { isUsdtAssetName } from "@/lib/usdt";
import {
  deleteTransaction,
  getTransactions,
  type TransactionApiDto,
} from "@/lib/api-client/transactions";
import { getAssets } from "@/lib/api-client/assets";
import { invalidatePortfolioData } from "@/lib/api-client/request-cache";
import { ApiClientError } from "@/lib/api-client/error";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { Card } from "@/components/ui/card";
import { cx } from "@/lib/cx";

const PAGE_LIMIT = 50;
const TYPE_FILTERS = ["BUY", "SELL", "DEPOSIT", "WITHDRAW", "TRANSFER"] as const;
const KNOWN_TYPES = new Set<string>(TYPE_FILTERS);

/** null/empty → "—"; preserves explicit 0 and false. */
function dash(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function dateText(tx: TransactionApiDto): string {
  return tx.transactionDate ? tx.transactionDate.slice(0, 19).replace("T", " ") : "—";
}

function numeric(value: string | null): number | null {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function amountText(tx: TransactionApiDto): string {
  const recorded = numeric(tx.monetaryAmount);
  if (recorded !== null) {
    const currency = tx.priceCurrency ?? "";
    return `${formatNumber(recorded, { digits: currency === "TOMAN" ? 0 : 2 })}${currency ? ` ${currency}` : ""}`;
  }
  // Legacy external rows still have an unambiguous projected value.
  if (tx.value !== null) {
    const currency = tx.valueCurrency ?? "";
    return `${formatNumber(tx.value, { digits: currency === "TOMAN" ? 0 : 2 })}${currency ? ` ${currency}` : ""}`;
  }
  return "—";
}

/**
 * The one number shown in the list. The stored/projected amount wins; legacy
 * BUY/SELL rows get a clearly-marked derived value. Transfers are units-only,
 * with an approximate value as a secondary line.
 */
function displayCurrency(tx: TransactionApiDto): string {
  if (tx.priceCurrency) return tx.priceCurrency;
  if (tx.valueCurrency) return tx.valueCurrency;
  if (isUsdtAssetName(tx.asset)) {
    const price = numeric(tx.pricePerUnit);
    return price !== null && price > 1000 ? "TOMAN" : "USD";
  }
  return tx.nativeCurrency;
}

function primaryAmount(tx: TransactionApiDto): {
  text: string;
  subtext: string | null;
  derived: boolean;
} {
  const qty = numeric(tx.quantity);
  const price = numeric(tx.pricePerUnit);
  const currency = displayCurrency(tx);

  if (tx.transactionType === "TRANSFER") {
    const text = qty === null ? "—" : `${dash(tx.quantity)} ${tx.assetDisplayName}`;
    let subtext: string | null = null;
    if (qty !== null) {
      if (price !== null) {
        subtext = `≈ ${formatNumber(qty * price, { digits: currency === "TOMAN" ? 0 : 2 })}${currency ? ` ${currency}` : ""}`;
      } else if (isUsdtAssetName(tx.asset)) {
        subtext = `≈ ${formatNumber(qty, { digits: 2 })} USD`;
      }
    }
    return { text, subtext, derived: subtext !== null };
  }

  if (tx.monetaryAmount !== null || tx.value !== null) {
    return { text: amountText(tx), subtext: null, derived: false };
  }

  const type = tx.transactionType;
  if ((type === "BUY" || type === "SELL") && qty !== null) {
    if (price !== null) {
      return {
        text: `~ ${formatNumber(qty * price, { digits: currency === "TOMAN" ? 0 : 2 })}${currency ? ` ${currency}` : ""}`,
        subtext: null,
        derived: true,
      };
    }
    if (isUsdtAssetName(tx.asset)) {
      return { text: `~ ${formatNumber(qty, { digits: 2 })} USD`, subtext: null, derived: true };
    }
    if (tx.nativeCurrency === "TOMAN") {
      return { text: `~ ${formatNumber(qty, { digits: 0 })} TOMAN`, subtext: null, derived: true };
    }
  }

  if ((type === "DEPOSIT" || type === "WITHDRAW") && qty !== null) {
    return {
      text: `~ ${formatNumber(qty, { digits: currency === "TOMAN" ? 0 : 2 })}${currency ? ` ${currency}` : ""}`,
      subtext: null,
      derived: true,
    };
  }

  return { text: "—", subtext: null, derived: false };
}

function priceText(tx: TransactionApiDto): string {
  if (tx.pricePerUnit === null) return "—";
  return `${tx.pricePerUnit}${tx.priceCurrency ? ` ${tx.priceCurrency}` : ""}`;
}

function feeText(tx: TransactionApiDto): string {
  const fee = numeric(tx.fee);
  if (fee === null) return "—";
  const currency = tx.feeCurrency ?? "";
  return `${formatNumber(fee, { digits: currency === "TOMAN" ? 0 : 2 })}${currency ? ` ${currency}` : ""}`;
}

function locationsText(tx: TransactionApiDto): string {
  return tx.fromLocation || tx.toLocation
    ? `${dash(tx.fromLocation)} → ${dash(tx.toLocation)}`
    : "—";
}

function TransactionActions({
  tx,
  onEdit,
  onDelete,
}: {
  tx: TransactionApiDto;
  onEdit: (tx: TransactionApiDto) => void;
  onDelete: (tx: TransactionApiDto) => void;
}) {
  const t = useTranslate();
  return (
    <div className="flex justify-end gap-2">
      <button
        type="button"
        onClick={() => onEdit(tx)}
        className="min-h-11 rounded-md border border-line px-3 text-[11.5px] font-semibold text-ink-muted transition-colors hover:text-ink lg:min-h-0 lg:px-2 lg:py-0.5 lg:text-[10.5px]"
      >
        {t("tx.editAction")}
      </button>
      <button
        type="button"
        onClick={() => onDelete(tx)}
        className="min-h-11 rounded-md border border-negative-line px-3 text-[11.5px] font-semibold text-negative lg:min-h-0 lg:px-2 lg:py-0.5 lg:text-[10.5px]"
      >
        {t("tx.deleteAction")}
      </button>
    </div>
  );
}

function TransactionMeta({ tx }: { tx: TransactionApiDto }) {
  const t = useTranslate();
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[10.5px] sm:grid-cols-4">
      <div><dt className="text-ink-faint">ID</dt><dd className="numeric text-ink-muted">{tx.id}</dd></div>
      <div><dt className="text-ink-faint">asset_id</dt><dd className="numeric text-ink-muted">{tx.assetId}</dd></div>
      <div><dt className="text-ink-faint">to_asset_id</dt><dd className="numeric text-ink-muted">{tx.toAssetId === null ? "—" : `${tx.toAssetId}${tx.toAssetName ? ` (${tx.toAssetName})` : ""}`}</dd></div>
      <div><dt className="text-ink-faint">group_id</dt><dd className="numeric text-ink-muted">{dash(tx.groupId)}</dd></div>
      <div><dt className="text-ink-faint">monetary_amount</dt><dd className="numeric text-ink-muted">{amountText(tx)}</dd></div>
      <div><dt className="text-ink-faint">price_per_unit</dt><dd className="numeric text-ink-muted">{priceText(tx)}</dd></div>
      <div><dt className="text-ink-faint">fee</dt><dd className="numeric text-ink-muted">{feeText(tx)}</dd></div>
      <div><dt className="text-ink-faint">price_currency</dt><dd className="text-ink-muted">{dash(tx.priceCurrency)}</dd></div>
      <div><dt className="text-ink-faint">fee_currency</dt><dd className="text-ink-muted">{dash(tx.feeCurrency)}</dd></div>
      <div><dt className="text-ink-faint">from_location</dt><dd className="text-ink-muted">{dash(tx.fromLocation)}</dd></div>
      <div><dt className="text-ink-faint">to_location</dt><dd className="text-ink-muted">{dash(tx.toLocation)}</dd></div>
      <div><dt className="text-ink-faint">is_external</dt><dd className="text-ink-muted">{tx.isExternal === null ? "—" : tx.isExternal ? t("tx.yes") : t("tx.no")}</dd></div>
      <div><dt className="text-ink-faint">quantity (stored)</dt><dd className="numeric text-ink-muted">{dash(tx.quantity)}</dd></div>
      <div><dt className="text-ink-faint">quantity_kind</dt><dd className="text-ink-muted">{dash(tx.quantityKind)}</dd></div>
      <div className="col-span-2"><dt className="text-ink-faint">transaction_date</dt><dd className="numeric text-ink-muted">{dateText(tx)}</dd></div>
      <div className="col-span-2"><dt className="text-ink-faint">notes</dt><dd className="text-ink-muted">{dash(tx.notes)}</dd></div>
    </dl>
  );
}

function TransactionsPageContent() {
  const t = useTranslate();
  const { locale } = useLocale();
  const { selectedId, loading: portfoliosLoading, error: listError, errorKind: listErrorKind, refresh: refreshPortfolios } = usePortfolio();

  const [rows, setRows] = useState<TransactionApiDto[]>([]);
  const [assets, setAssets] = useState<{ id: number; displayName: string; nativeCurrency: string }[]>([]);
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
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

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
        setAssets(assetRows.map((a) => ({ id: a.id, displayName: a.displayName, nativeCurrency: a.nativeCurrency ?? "" })));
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
    invalidatePortfolioData();
    setMessage(msg);
    setFormOpen(false);
    setEditing(null);
    setAttempt((value) => value + 1);
  }

  function toggleExpanded(id: number) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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

  function typeLabel(raw: string): string {
    return KNOWN_TYPES.has(raw) ? t(`activity.types.${raw}` as never) : raw;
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
        <>
          {/* Phones: one card per transaction instead of a 1100px-wide table. */}
          <ul className="divide-y divide-line-soft lg:hidden">
            {rows.map((tx) => {
              const isOpen = expanded.has(tx.id);
              const primary = primaryAmount(tx);
              return (
                <li key={tx.id}>
                  <div className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[12.5px] font-semibold text-ink">
                          {tx.assetDisplayName}
                        </span>
                        <span className="rounded-full border border-line bg-surface-sunken px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                          {typeLabel(tx.transactionType)}
                        </span>
                      </div>
                      <p className="numeric mt-1 text-[10.5px] text-ink-faint">{dateText(tx)}</p>
                      <p
                        className="numeric mt-2 text-[13px] font-semibold text-ink"
                        title={primary.derived ? t("tx.derivedHint") : undefined}
                      >
                        {primary.text}
                      </p>
                      {primary.subtext ? (
                        <p className="numeric mt-0.5 text-[10.5px] text-ink-faint">{primary.subtext}</p>
                      ) : null}
                      {tx.fromLocation || tx.toLocation ? (
                        <p className="mt-0.5 text-[10.5px] text-ink-muted">{locationsText(tx)}</p>
                      ) : tx.notes ? (
                        <p className="mt-0.5 truncate text-[10.5px] text-ink-muted" title={tx.notes}>
                          {tx.notes}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExpanded(tx.id)}
                      aria-expanded={isOpen}
                      aria-label={t("tx.details")}
                      className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:text-ink"
                    >
                      <ChevronDown
                        className={cx("size-4 transition-transform", isOpen && "rotate-180")}
                        strokeWidth={2.2}
                      />
                    </button>
                  </div>
                  {isOpen ? (
                    <div className="border-t border-line-soft bg-surface-sunken/40 px-4 py-3">
                      <TransactionMeta tx={tx} />
                      <div className="mt-3">
                        <TransactionActions
                          tx={tx}
                          onEdit={(row) => {
                            setEditing(row);
                            setFormOpen(true);
                          }}
                          onDelete={(row) => {
                            setDeleteError(null);
                            setDeleting(row);
                          }}
                        />
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[1000px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow w-8 px-2 py-1" />
                <th scope="col" className="th-eyebrow px-3 py-1 text-start whitespace-nowrap">{t("tx.colDate")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-start whitespace-nowrap">{t("tx.asset")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-start whitespace-nowrap">{t("tx.type")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-end whitespace-nowrap">{t("tx.colAmountUnits")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-end whitespace-nowrap">{t("tx.unitPrice")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-end whitespace-nowrap">{t("tx.fee")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-start whitespace-nowrap">{t("tx.notes")}</th>
                <th scope="col" className="th-eyebrow px-3 py-1 text-end whitespace-nowrap">{t("tx.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => {
                const isOpen = expanded.has(tx.id);
                const primary = primaryAmount(tx);
                return (
                  <Fragment key={tx.id}>
                    <tr className="border-b border-line-soft last:border-b-0">
                      <td className="px-2 py-2 align-middle">
                        <button
                          type="button"
                          onClick={() => toggleExpanded(tx.id)}
                          aria-expanded={isOpen}
                          aria-label={t("tx.details")}
                          className="flex size-5 items-center justify-center rounded border border-line text-ink-muted hover:text-ink"
                        >
                          <ChevronDown className={cx("size-3 transition-transform", isOpen && "rotate-180")} strokeWidth={2.2} />
                        </button>
                      </td>
                      <td className="numeric px-3 py-2 text-[11px] whitespace-nowrap text-ink-muted">
                        {dateText(tx)}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-ink">
                        <div className="font-medium">{tx.assetDisplayName}</div>
                        {tx.fromLocation || tx.toLocation ? (
                          <p className="mt-0.5 text-[10px] text-ink-faint">{locationsText(tx)}</p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-[11px] whitespace-nowrap text-ink-muted">
                        {typeLabel(tx.transactionType)}
                      </td>
                      <td
                        className="numeric px-3 py-2 text-end text-[11px] whitespace-nowrap text-ink"
                        title={primary.derived ? t("tx.derivedHint") : undefined}
                      >
                        <div>{primary.text}</div>
                        {primary.subtext ? (
                          <div className="text-[10px] font-normal text-ink-faint">{primary.subtext}</div>
                        ) : null}
                      </td>
                      <td className="numeric px-3 py-2 text-end text-[11px] whitespace-nowrap text-ink-muted">
                        {priceText(tx)}
                      </td>
                      <td className="numeric px-3 py-2 text-end text-[11px] whitespace-nowrap text-ink-muted">
                        {feeText(tx)}
                      </td>
                      <td
                        className="max-w-[220px] truncate px-3 py-2 text-[11px] text-ink-muted"
                        title={tx.notes ?? undefined}
                      >
                        {dash(tx.notes)}
                      </td>
                      <td className="px-3 py-2 text-end whitespace-nowrap">
                        <TransactionActions
                          tx={tx}
                          onEdit={(row) => {
                            setEditing(row);
                            setFormOpen(true);
                          }}
                          onDelete={(row) => {
                            setDeleteError(null);
                            setDeleting(row);
                          }}
                        />
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr key={`${tx.id}-details`} className="border-b border-line-soft bg-surface-sunken/40">
                        <td colSpan={9} className="px-4 py-2">
                          <TransactionMeta tx={tx} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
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
