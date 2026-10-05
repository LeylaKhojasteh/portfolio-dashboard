export interface AssetDto {
  id: number;
  name: string;
  type: string;
  location: string;
  description: string | null;
  nativeCurrency: string;
  displayName: string;
}

export interface AssetWithLatestHoldingDto extends AssetDto {
  latestHolding: {
    recordDate: Date;
    amount: number;
    notes: string | null;
  } | null;
}
