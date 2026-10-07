import type { Currency } from "@/types";
import { ensureOk } from "@/lib/api-client/error";

export interface AssetApiDto {
  id: number;
  /** Raw name from the DB. */
  name: string;
  /** Translated asset name only — never includes the location. */
  displayName: string;
  /** Translated generic storage category (Wallet / Exchange / Broker / Vault / Home). */
  location: string;
  /** Unknown currency is null, never assumed USD. */
  nativeCurrency: Currency | null;
  /** Holding value in USD; null when the conversion rate/currency is unknown. */
  value: number | null;
  /** Recorded monetary value in `nativeCurrency`; null when no holding exists. */
  nativeValue: number | null;
  price: number | null;
  change24h: number | null;
  sparkline: number[];
  /** Share of the convertible USD subtotal; null when unknown. */
  allocation: number | null;
  /** True when the asset has no holding (or no usable value). */
  missing: boolean;
  paletteKey: string;
  /** Optional explicit Binance spot symbol, or null. */
  quoteSymbol: string | null;
}

export async function getAssets(portfolioId: number, language: "EN" | "FA" = "EN"): Promise<AssetApiDto[]> {
  const params = new URLSearchParams({ portfolioId: String(portfolioId), lang: language });
  const res = await fetch(`/api/assets?${params.toString()}`, { cache: "no-store" });
  await ensureOk(res);
  const json = await res.json();
  return json.data;
}

export interface NewAssetInput {
  name: string;
  type: string;
  location: string;
  description?: string;
  notes?: string;
  /** Recorded monetary value (decimal string; zero allowed). */
  value: string;
  currency: "USD" | "TOMAN";
  valuationDate: string;
  /** Optional explicit Binance spot symbol (e.g. "BTCUSDT"). */
  quoteSymbol?: string;
}

export interface NewValuationInput {
  value: string;
  currency?: "USD" | "TOMAN";
  valuationDate: string;
  notes?: string;
}

async function readData<T>(res: Response): Promise<T> {
  await ensureOk(res);
  const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T } | null;
  if (!json || json.ok !== true) throw new Error("Request failed");
  return json.data as T;
}

export async function createAsset(portfolioId: number, input: NewAssetInput): Promise<{ assetId: number }> {
  const res = await fetch(`/api/assets?portfolioId=${portfolioId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  return readData<{ assetId: number }>(res);
}

export async function recordAssetValuation(
  portfolioId: number,
  assetId: number,
  input: NewValuationInput,
): Promise<{ holdingId: number }> {
  const res = await fetch(`/api/assets/${assetId}/valuations?portfolioId=${portfolioId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  return readData<{ holdingId: number }>(res);
}
