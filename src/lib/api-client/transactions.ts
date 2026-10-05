export interface TransactionApiDto {
  id: number;
  /** Translated asset name only — never includes the location. */
  assetDisplayName: string;
  /** Translated generic storage category (Wallet / Exchange / Broker / Vault / Home). */
  location: string;
  type: "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";
  amount: number;
  value: number;
  date: string;
}

export async function getTransactions(limit?: number, assetId?: number, language: "EN" | "FA" = "EN"): Promise<TransactionApiDto[]> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.set("limit", String(limit));
  if (assetId !== undefined) params.set("assetId", String(assetId));
  params.set("lang", language);

  const res = await fetch(`/api/transactions?${params.toString()}`, { next: { revalidate: 30 } });
  if (!res.ok) throw new Error("Failed to fetch transactions");
  const json = await res.json();
  return json.data;
}
