export interface TransactionApiDto {
  id: number;
  asset: string;
  assetDisplayName: string;
  symbol: string;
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

  const url = `/api/transactions${params.toString() ? `?${params.toString()}` : ""}`;
  const res = await fetch(url, { next: { revalidate: 30 } });
  if (!res.ok) throw new Error("Failed to fetch transactions");
  const json = await res.json();
  return json.data;
}
