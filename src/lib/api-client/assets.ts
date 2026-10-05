import type { Currency } from "@/types";

export interface AssetApiDto {
  id: number;
  name: string;
  displayName: string;
  symbol: string;
  quantity: number | null;
  nativeCurrency: Currency;
  value: number;
  nativeValue: number;
  price: number | null;
  change24h: number | null;
  sparkline: number[];
  allocation: number;
  paletteKey: string;
}

export async function getAssets(): Promise<AssetApiDto[]> {
  const res = await fetch("/api/assets", { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Failed to fetch assets");
  const json = await res.json();
  return json.data;
}
