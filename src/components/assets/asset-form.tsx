"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { useTranslate } from "@/components/layout/locale-provider";
import {
  createAsset,
  recordAssetValuation,
  type AssetApiDto,
  type NewAssetInput,
} from "@/lib/api-client/assets";
import { searchInstruments, type InstrumentOption } from "@/lib/api-client/quotes";
import { ApiClientError } from "@/lib/api-client/error";

const single = "w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-accent-line disabled:opacity-60";
const CURRENCIES: Array<"USD" | "TOMAN"> = ["USD", "TOMAN"];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

type Mode = "create" | "valuation";

/**
 * Records an asset's monetary valuation. "create" makes a new asset + its dated
 * holding; "valuation" adds a dated holding to an existing asset. The amount is
 * explicitly a recorded value (not quantity or cost).
 */
export function AssetForm({
  mode,
  portfolioId,
  asset,
  onClose,
  onSaved,
}: {
  mode: Mode;
  portfolioId: number;
  asset?: AssetApiDto;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useTranslate();
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState<"USD" | "TOMAN">("USD");
  const [date, setDate] = useState(todayIso());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Optional explicit Binance instrument (create mode only).
  const [quoteSymbol, setQuoteSymbol] = useState<string | null>(null);
  const [instrumentQuery, setInstrumentQuery] = useState("");
  const [instrumentOptions, setInstrumentOptions] = useState<InstrumentOption[]>([]);
  const [instrumentAvailable, setInstrumentAvailable] = useState<boolean | null>(null);

  async function searchInstrument(query: string) {
    setInstrumentQuery(query);
    if (query.trim().length < 2) {
      setInstrumentOptions([]);
      return;
    }
    try {
      const result = await searchInstruments(query.trim());
      setInstrumentAvailable(result.available);
      setInstrumentOptions(result.symbols);
    } catch {
      setInstrumentAvailable(false);
      setInstrumentOptions([]);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return; // protect against repeated submission
    setBusy(true);
    setError(null);
    try {
      if (mode === "create") {
        const payload: NewAssetInput = {
          name,
          type,
          location,
          description: description || undefined,
          notes: notes || undefined,
          value,
          currency,
          valuationDate: date,
          ...(quoteSymbol ? { quoteSymbol } : {}),
        };
        await createAsset(portfolioId, payload);
        onSaved(t("assetForm.created"));
      } else if (asset) {
        await recordAssetValuation(portfolioId, asset.id, {
          value,
          currency,
          valuationDate: date,
          notes: notes || undefined,
        });
        onSaved(t("assetForm.valuationCreated"));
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
          {mode === "create" ? t("assetForm.addTitle") : t("assetForm.valuationTitle")}
        </h2>
        {asset ? <p className="mt-1 text-[11px] text-ink-muted">{asset.displayName}</p> : null}

        {error ? (
          <p className="mt-3 rounded-md border border-negative-line bg-negative-soft px-3 py-2 text-[11.5px] text-negative">{error}</p>
        ) : null}

        <form className="mt-4 flex flex-col gap-3" onSubmit={submit} noValidate>
          {mode === "create" ? (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.name")}</span>
                <input className={single} value={name} onChange={(e) => setName(e.target.value)} disabled={busy} required />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.type")}</span>
                <input className={single} value={type} onChange={(e) => setType(e.target.value)} disabled={busy} required />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.location")}</span>
                <input className={single} value={location} onChange={(e) => setLocation(e.target.value)} disabled={busy} required />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.description")}</span>
                <input className={single} value={description} onChange={(e) => setDescription(e.target.value)} disabled={busy} />
              </label>
              <div className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.instrument")}</span>
                <input
                  className={single}
                  value={instrumentQuery}
                  onChange={(e) => void searchInstrument(e.target.value)}
                  placeholder={t("assetForm.instrumentPlaceholder")}
                  disabled={busy}
                />
                {instrumentAvailable === false ? (
                  <span className="text-[9.5px] text-ink-faint">{t("assetForm.instrumentUnavailable")}</span>
                ) : null}
                {instrumentOptions.length > 0 ? (
                  <select
                    className={single}
                    value={quoteSymbol ?? ""}
                    onChange={(e) => setQuoteSymbol(e.target.value || null)}
                    disabled={busy}
                  >
                    <option value="">{t("assetForm.instrumentNone")}</option>
                    {instrumentOptions.map((option) => (
                      <option key={option.symbol} value={option.symbol}>
                        {option.symbol}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </>
          ) : null}

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.value")}</span>
            <input
              className={single}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              disabled={busy}
              required
            />
            <span className="text-[9.5px] text-ink-faint">{t("assetForm.valueHint")}</span>
          </label>

          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.currency")}</span>
              <select
                className={single}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as "USD" | "TOMAN")}
                disabled={busy}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.date")}</span>
              <input type="date" className={single} value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} required />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-ink-muted">{t("assetForm.notes")}</span>
            <input className={single} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={busy} />
          </label>

          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={busy} className="rounded-md border border-line bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink-muted disabled:opacity-60">
              {t("assetForm.cancel")}
            </button>
            <button type="submit" disabled={busy} className="rounded-md border border-accent-line bg-accent-soft px-3 py-1.5 text-[11.5px] font-semibold text-accent-deep disabled:opacity-60">
              {busy ? t("assetForm.saving") : mode === "create" ? t("assetForm.create") : t("assetForm.recordValue")}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
