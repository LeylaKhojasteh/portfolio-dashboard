"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { useTranslate } from "@/components/layout/locale-provider";
import {
  createTransaction,
  updateTransaction,
  type TransactionApiDto,
  type TransactionInput,
} from "@/lib/api-client/transactions";
import { ApiClientError } from "@/lib/api-client/error";

interface AssetOption {
  id: number;
  displayName: string;
  nativeCurrency: string;
}

type TxType = TransactionInput["type"];
type CurrencyCode = "USD" | "TOMAN";
const TYPES: TxType[] = ["BUY", "SELL", "DEPOSIT", "WITHDRAW", "TRANSFER"];
const CURRENCIES: CurrencyCode[] = ["USD", "TOMAN"];

const fieldClass =
  "w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-accent-line disabled:opacity-60";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Display-only preview of units = amount / unitPrice (server is authoritative). */
function previewUnits(amount: string, price: string): string {
  const a = Number(amount);
  const p = Number(price);
  if (!Number.isFinite(a) || !Number.isFinite(p) || a <= 0 || p <= 0) return "";
  const units = a / p;
  if (!Number.isFinite(units) || units <= 0) return "";
  return units.toFixed(8).replace(/\.?0+$/, "");
}

/** Modal for creating or editing one transaction. Type drives visible fields. */
export function TransactionForm({
  portfolioId,
  assets,
  initial,
  onClose,
  onSaved,
}: {
  portfolioId: number;
  assets: AssetOption[];
  initial: TransactionApiDto | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useTranslate();
  const [type, setType] = useState<TxType>((initial?.transactionType as TxType) ?? "BUY");
  const [assetId, setAssetId] = useState<number>(initial?.assetId ?? assets[0]?.id ?? 0);
  const [currency, setCurrency] = useState<CurrencyCode>(
    (initial?.priceCurrency as CurrencyCode) ?? ((assets[0]?.nativeCurrency as CurrencyCode) || "USD"),
  );
  const [monetaryAmount, setMonetaryAmount] = useState(initial?.monetaryAmount ?? "");
  const [unitPrice, setUnitPrice] = useState(initial?.pricePerUnit ?? "");
  const [units, setUnits] = useState(initial?.quantity ?? "");
  const [fee, setFee] = useState(initial?.fee ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [fromLocation, setFromLocation] = useState(initial?.fromLocation ?? "");
  const [toLocation, setToLocation] = useState(initial?.toLocation ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTrade = type === "BUY" || type === "SELL";
  const isExternal = type === "DEPOSIT" || type === "WITHDRAW";
  const isTransfer = type === "TRANSFER";
  const derivedUnits = !isTransfer && unitPrice.trim() ? previewUnits(monetaryAmount, unitPrice) : "";

  function changeAsset(id: number) {
    setAssetId(id);
    if (!initial) {
      const native = assets.find((item) => item.id === id)?.nativeCurrency as CurrencyCode | undefined;
      if (native) setCurrency(native);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return; // protect against repeated submission
    setBusy(true);
    setError(null);

    const payload: TransactionInput = {
      type,
      assetId,
      date,
      ...(isTransfer
        ? { units, fromLocation, toLocation }
        : {
            monetaryAmount,
            currency,
            ...(isTrade || unitPrice.trim() ? { unitPrice } : {}),
          }),
      ...(fee.trim() ? { fee } : {}),
      ...(notes.trim() ? { notes } : {}),
    };

    try {
      if (initial) {
        await updateTransaction(portfolioId, initial.id, payload);
        onSaved(t("tx.updated"));
      } else {
        await createTransaction(portfolioId, payload);
        onSaved(t("tx.created"));
      }
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : t("auth.genericError"));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/30 p-4" role="dialog" aria-modal="true">
      <Card className="w-full max-w-md gap-0 p-5">
        <h2 className="text-[14px] font-semibold tracking-tight text-ink">
          {initial ? t("tx.edit") : t("tx.new")}
        </h2>

        {error ? (
          <p className="mt-3 rounded-md border border-negative-line bg-negative-soft px-3 py-2 text-[11.5px] text-negative">
            {error}
          </p>
        ) : null}

        <form className="mt-4 flex flex-col gap-3" onSubmit={submit}>
          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.type")}</span>
            <select className={fieldClass} value={type} onChange={(e) => setType(e.target.value as TxType)} disabled={busy}>
              {TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(`activity.types.${value}` as never)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.asset")}</span>
            <select className={fieldClass} value={assetId} onChange={(e) => changeAsset(Number(e.target.value))} disabled={busy}>
              {assets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.displayName}
                </option>
              ))}
            </select>
          </label>

          {isTransfer ? (
            <>
              <p className="text-[10.5px] text-ink-muted">{t("tx.transferNote")}</p>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.units")}</span>
                <input
                  className={fieldClass}
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  inputMode="decimal"
                  placeholder="0.00"
                  disabled={busy}
                  required
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.fromLocation")}</span>
                <input className={fieldClass} value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} disabled={busy} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.toLocation")}</span>
                <input className={fieldClass} value={toLocation} onChange={(e) => setToLocation(e.target.value)} disabled={busy} />
              </label>
            </>
          ) : (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">
                  {t("tx.monetaryAmount")}
                </span>
                <input
                  className={fieldClass}
                  value={monetaryAmount}
                  onChange={(e) => setMonetaryAmount(e.target.value)}
                  inputMode="decimal"
                  placeholder="0.00"
                  disabled={busy}
                  required
                />
                {isExternal ? (
                  <span className="text-[10px] text-ink-faint">{t("tx.capitalHint")}</span>
                ) : null}
              </label>

              <div className="flex gap-2">
                <label className="flex flex-1 flex-col gap-1">
                  <span className="text-[10.5px] font-medium text-ink-muted">
                    {t("tx.unitPrice")}{isExternal ? ` — ${t("tx.optional")}` : ""}
                  </span>
                  <input
                    className={fieldClass}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    inputMode="decimal"
                    placeholder="0.00"
                    disabled={busy}
                    required={isTrade}
                  />
                </label>
                <label className="flex w-24 flex-col gap-1">
                  <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.currency")}</span>
                  <select className={fieldClass} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} disabled={busy}>
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {derivedUnits ? (
                <p className="text-[10.5px] text-ink-muted">
                  {t("tx.units")}: <span className="numeric text-ink">{derivedUnits}</span>
                </p>
              ) : null}
            </>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.fee")} (USD)</span>
            <input
              className={fieldClass}
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              disabled={busy}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.notes")}</span>
            <input className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={busy} />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.date")}</span>
            <input type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} required />
          </label>

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink-muted disabled:opacity-60"
            >
              {t("tx.cancel")}
            </button>
            <button
              type="submit"
              disabled={busy || assets.length === 0}
              className="rounded-md border border-accent-line bg-accent-soft px-3 py-1.5 text-[11.5px] font-semibold text-accent-deep disabled:opacity-60"
            >
              {busy ? t("tx.saving") : initial ? t("tx.save") : t("tx.create")}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
