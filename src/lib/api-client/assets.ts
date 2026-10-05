import type { Currency } from "@/types";

export interface AssetApiDto {
  id: number;
  /** Raw name from the DB. */
  name: string;
  /** Translated asset name only — never includes the location. */
  displayName: string;
  /** Translated generic storage category (Wallet / Exchange / Broker / Vault / Home). */
  location: string;
  nativeCurrency: Currency;
  value: number;
  nativeValue: number;
  price: number | null;
  change24h: number | null;
  sparkline: number[];
  allocation: number;
  paletteKey: string;
}

export async function getAssets(language: "EN" | "FA" = "EN"): Promise<AssetApiDto[]> {
  const res = await fetch(`/api/assets?lang=${language}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Failed to fetch assets");
  const json = await res.json();
  return json.data;
}
