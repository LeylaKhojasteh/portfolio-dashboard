import { ensureOk } from "@/lib/api-client/error";

export interface TransactionApiDto {
  id: number;
  assetId: number;
  /** Translated asset name only — never includes the location. */
  assetDisplayName: string;
  /** Translated generic storage category (Wallet / Exchange / Broker / Vault / Home). */
  location: string;
  type: "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";
  /** Recorded quantity/amount; null when the DB has no value. */
  amount: number | null;
  /** Monetary notional; null when the contract does not determine it. */
  value: number | null;
  /** Currency of `value`; null means unknown, so it must not be shown as USD. */
  valueCurrency: "USD" | "TOMAN" | null;
  date: string;
  // Raw fields for editing (decimal strings preserve precision).
  quantity: string | null;
  pricePerUnit: string | null;
  priceCurrency: string | null;
  fee: string | null;
  feeCurrency: string | null;
  isExternal: boolean | null;
  quantityKind: string | null;
  fromLocation: string | null;
  toLocation: string | null;
  toAssetId: number | null;
}

export interface TransactionInput {
  type: "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";
  assetId: number;
  quantity: string;
  pricePerUnit?: string;
  priceCurrency?: "USD" | "TOMAN";
  fee?: string;
  feeCurrency?: "USD" | "TOMAN";
  date: string;
  fromLocation?: string;
  toLocation?: string;
  toAssetId?: number | null;
  /** External DEPOSIT/WITHDRAW only. */
  quantityKind?: "cash" | "in-kind";
  /** Required when quantityKind is "cash". */
  cashCurrency?: "USD" | "TOMAN";
}

async function readData<T>(res: Response): Promise<T> {
  await ensureOk(res);
  const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T } | null;
  if (!json || json.ok !== true) throw new Error("Request failed");
  return json.data as T;
}

export async function getTransactions(
  portfolioId: number,
  options: {
    limit?: number;
    offset?: number;
    type?: string;
    assetId?: number;
    language?: "EN" | "FA";
  } = {},
): Promise<TransactionApiDto[]> {
  const params = new URLSearchParams({ portfolioId: String(portfolioId) });
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.offset !== undefined) params.set("offset", String(options.offset));
  if (options.type) params.set("type", options.type);
  if (options.assetId !== undefined) params.set("assetId", String(options.assetId));
  params.set("lang", options.language ?? "EN");

  const res = await fetch(`/api/transactions?${params.toString()}`, { cache: "no-store" });
  return readData<TransactionApiDto[]>(res);
}

export async function createTransaction(portfolioId: number, input: TransactionInput): Promise<{ id: number }> {
  const res = await fetch(`/api/transactions?portfolioId=${portfolioId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  return readData<{ id: number }>(res);
}

export async function updateTransaction(
  portfolioId: number,
  id: number,
  input: TransactionInput,
): Promise<{ id: number }> {
  const res = await fetch(`/api/transactions/${id}?portfolioId=${portfolioId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  return readData<{ id: number }>(res);
}

export async function deleteTransaction(portfolioId: number, id: number): Promise<{ id: number }> {
  const res = await fetch(`/api/transactions/${id}?portfolioId=${portfolioId}`, {
    method: "DELETE",
    cache: "no-store",
  });
  return readData<{ id: number }>(res);
}
