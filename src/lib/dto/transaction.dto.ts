export interface TransactionDto {
  id: number;
  assetId: number;
  asset: string;
  /** Translated asset name — never includes the location. */
  assetDisplayName: string;
  /** Raw location value from the asset (translated at the API layer). */
  assetLocation: string;
  transactionType: string;
  quantity: number | null;
  pricePerUnit: number | null;
  fee: number | null;
  transactionDate: Date | null;
  groupId: number | null;
  notes: string | null;
  fromLocation: string | null;
  toLocation: string | null;
  toAssetId: number | null;
  /** DB native_currency of the leg's asset (USD/TOMAN), for flow conversion. */
  nativeCurrency: string;
  /** Raw asset name, used to identify an explicit USDT instrument. */
  assetName: string;
  /** Stage 3 explicit fields; null on legacy rows (unknown). */
  priceCurrency: string | null;
  feeCurrency: string | null;
  isExternal: boolean | null;
  quantityKind: string | null;
  /** Owner-confirmed monetary principal, stored separately from quantity. */
  monetaryAmount: number | null;
}
