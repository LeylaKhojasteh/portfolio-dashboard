export interface TransactionDto {
  id: number;
  assetId: number;
  asset: string;
  assetDisplayName: string;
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
}
