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
}

type TxType = TransactionInput["type"];
const TYPES: TxType[] = ["BUY", "SELL", "DEPOSIT", "WITHDRAW", "TRANSFER"];
const CURRENCIES: Array<"USD" | "TOMAN"> = ["USD", "TOMAN"];

const fieldClass =
  "w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-accent-line disabled:opacity-60";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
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
  const [type, setType] = useState<TxType>((initial?.type as TxType) ?? "BUY");
  const [assetId, setAssetId] = useState<number>(initial?.assetId ?? assets[0]?.id ?? 0);
  const [quantity, setQuantity] = useState(initial?.quantity ?? "");
  const [pricePerUnit, setPricePerUnit] = useState(initial?.pricePerUnit ?? "");
  const [priceCurrency, setPriceCurrency] = useState<"USD" | "TOMAN">(
    (initial?.priceCurrency as "USD" | "TOMAN") ?? "USD",
  );
  const [fee, setFee] = useState(initial?.fee ?? "");
  const [feeCurrency, setFeeCurrency] = useState<"USD" | "TOMAN">(
    (initial?.feeCurrency as "USD" | "TOMAN") ?? "USD",
  );
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [fromLocation, setFromLocation] = useState(initial?.fromLocation ?? "");
  const [toLocation, setToLocation] = useState(initial?.toLocation ?? "");
  const [quantityKind, setQuantityKind] = useState<"cash" | "in-kind">(
    (initial?.quantityKind as "cash" | "in-kind") ?? "cash",
  );
  const [cashCurrency, setCashCurrency] = useState<"USD" | "TOMAN">(
    (initial?.priceCurrency as "USD" | "TOMAN") ?? "USD",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTrade = type === "BUY" || type === "SELL";
  const isTransfer = type === "TRANSFER";
  const isExternal = type === "DEPOSIT" || type === "WITHDRAW";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return; // protect against repeated submission
    setBusy(true);
    setError(null);

    const payload: TransactionInput = {
      type,
      assetId,
      quantity,
      date,
      ...(isTrade ? { pricePerUnit, priceCurrency } : {}),
      ...(isExternal ? { quantityKind, ...(quantityKind === "cash" ? { cashCurrency } : {}) } : {}),
      ...(fee.trim() && fee.trim() !== "0" ? { fee, feeCurrency } : {}),
      ...(isTransfer ? { fromLocation, toLocation } : {}),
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
            <select
              className={fieldClass}
              value={assetId}
              onChange={(e) => setAssetId(Number(e.target.value))}
              disabled={busy}
            >
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.displayName}
                </option>
              ))}
            </select>
          </label>

          {isExternal ? (
            <div className="flex gap-2">
              <label className="flex flex-1 flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.kind")}</span>
                <select className={fieldClass} value={quantityKind} onChange={(e) => setQuantityKind(e.target.value as "cash" | "in-kind")} disabled={busy}>
                  <option value="cash">{t("tx.kindCash")}</option>
                  <option value="in-kind">{t("tx.kindInKind")}</option>
                </select>
              </label>
              {quantityKind === "cash" ? (
                <label className="flex flex-1 flex-col gap-1">
                  <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.cashCurrency")}</span>
                  <select className={fieldClass} value={cashCurrency} onChange={(e) => setCashCurrency(e.target.value as "USD" | "TOMAN")} disabled={busy}>
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">
              {isExternal && quantityKind === "cash" ? t("tx.cashAmount") : t("tx.quantity")}
            </span>
            <input
              className={fieldClass}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              inputMode="decimal"
              placeholder="0.00"
              disabled={busy}
              required
            />
            {isExternal && quantityKind === "cash" ? null : (
              <span className="text-[9.5px] text-ink-faint">{t("tx.unitsHint")}</span>
            )}
          </label>

          {isTrade ? (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.pricePerUnit")}</span>
                <input
                  className={fieldClass}
                  value={pricePerUnit}
                  onChange={(e) => setPricePerUnit(e.target.value)}
                  inputMode="decimal"
                  placeholder="0.00"
                  disabled={busy}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.priceCurrency")}</span>
                <select className={fieldClass} value={priceCurrency} onChange={(e) => setPriceCurrency(e.target.value as "USD" | "TOMAN")} disabled={busy}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          {isTransfer ? (
            <>
              <p className="text-[10.5px] text-ink-muted">{t("tx.transferNote")}</p>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.fromLocation")}</span>
                <input className={fieldClass} value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} disabled={busy} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.toLocation")}</span>
                <input className={fieldClass} value={toLocation} onChange={(e) => setToLocation(e.target.value)} disabled={busy} />
              </label>
            </>
          ) : null}

          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.fee")}</span>
              <input
                className={fieldClass}
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                inputMode="decimal"
                placeholder="0"
                disabled={busy}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[10.5px] font-medium text-ink-muted">{t("tx.feeCurrency")}</span>
              <select className={fieldClass} value={feeCurrency} onChange={(e) => setFeeCurrency(e.target.value as "USD" | "TOMAN")} disabled={busy}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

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
