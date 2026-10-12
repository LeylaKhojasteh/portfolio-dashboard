import { prisma } from "@/lib/prisma";
import type { TransactionDto } from "@/lib/dto/transaction.dto";
import { translateAssetName, type Language } from "@/lib/i18n/assets";

function mapTransaction(
  tx: {
    id: number;
    asset_id: number;
    transaction_type: string;
    quantity: unknown;
    price_per_unit: unknown;
    fee: unknown;
    transaction_date: Date | null;
    group_id: number | null;
    notes: string | null;
    from_location: string | null;
    to_location: string | null;
    to_asset_id: number | null;
    price_currency: string | null;
    fee_currency: string | null;
    is_external: boolean | null;
    quantity_kind: string | null;
    monetary_amount: unknown;
    assets_transactions_asset_idToassets: { name: string; location: string; native_currency: string } | null;
  },
  language: Language,
): TransactionDto {
  const assetName = tx.assets_transactions_asset_idToassets?.name ?? `Asset #${tx.asset_id}`;
  return {
    id: tx.id,
    assetId: tx.asset_id,
    asset: assetName,
    assetDisplayName: translateAssetName(assetName, language),
    assetLocation: tx.assets_transactions_asset_idToassets?.location ?? "",
    transactionType: tx.transaction_type,
    quantity: tx.quantity != null ? Number(tx.quantity) : null,
    pricePerUnit: tx.price_per_unit != null ? Number(tx.price_per_unit) : null,
    fee: tx.fee != null ? Number(tx.fee) : null,
    transactionDate: tx.transaction_date,
    groupId: tx.group_id,
    notes: tx.notes,
    fromLocation: tx.from_location,
    toLocation: tx.to_location,
    toAssetId: tx.to_asset_id,
    nativeCurrency: tx.assets_transactions_asset_idToassets?.native_currency ?? "USD",
    assetName: tx.assets_transactions_asset_idToassets?.name ?? `Asset #${tx.asset_id}`,
    priceCurrency: tx.price_currency,
    feeCurrency: tx.fee_currency,
    isExternal: tx.is_external,
    quantityKind: tx.quantity_kind,
    monetaryAmount: tx.monetary_amount != null ? Number(tx.monetary_amount) : null,
  };
}

export const transactionRepository = {
  async getAllTransactions(portfolioId: number, language: Language = "EN"): Promise<TransactionDto[]> {
    const transactions = await prisma.transactions.findMany({
      where: { assets_transactions_asset_idToassets: { portfolio_id: portfolioId } },
      orderBy: { transaction_date: "asc" },
      select: {
        id: true,
        asset_id: true,
        transaction_type: true,
        quantity: true,
        price_per_unit: true,
        fee: true,
        transaction_date: true,
        group_id: true,
        notes: true,
        from_location: true,
        to_location: true,
        to_asset_id: true,
        price_currency: true,
        fee_currency: true,
        is_external: true,
        quantity_kind: true,
        monetary_amount: true,
                                assets_transactions_asset_idToassets: {
          select: { name: true, location: true, native_currency: true },
        },
      },
    });

    return transactions.map((tx) => mapTransaction(tx, language));
  },

  async getRecentTransactions(
    portfolioId: number,
    limit = 50,
    language: Language = "EN",
  ): Promise<TransactionDto[]> {
    const transactions = await prisma.transactions.findMany({
      where: { assets_transactions_asset_idToassets: { portfolio_id: portfolioId } },
      orderBy: { transaction_date: "desc" },
      take: limit,
      select: {
        id: true,
        asset_id: true,
        transaction_type: true,
        quantity: true,
        price_per_unit: true,
        fee: true,
        transaction_date: true,
        group_id: true,
        notes: true,
        from_location: true,
        to_location: true,
        to_asset_id: true,
        price_currency: true,
        fee_currency: true,
        is_external: true,
        quantity_kind: true,
        monetary_amount: true,
                                assets_transactions_asset_idToassets: {
          select: { name: true, location: true, native_currency: true },
        },
      },
    });

    return transactions.map((tx) => mapTransaction(tx, language));
  },

  async getTransactionsByAsset(
    assetId: number,
    portfolioId: number,
    language: Language = "EN",
  ): Promise<TransactionDto[]> {
    const transactions = await prisma.transactions.findMany({
      // The asset filter must not bypass ownership: scope through the asset's portfolio.
      where: { asset_id: assetId, assets_transactions_asset_idToassets: { portfolio_id: portfolioId } },
      orderBy: { transaction_date: "desc" },
      select: {
        id: true,
        asset_id: true,
        transaction_type: true,
        quantity: true,
        price_per_unit: true,
        fee: true,
        transaction_date: true,
        group_id: true,
        notes: true,
        from_location: true,
        to_location: true,
        to_asset_id: true,
        price_currency: true,
        fee_currency: true,
        is_external: true,
        quantity_kind: true,
        monetary_amount: true,
                                assets_transactions_asset_idToassets: {
          select: { name: true, location: true, native_currency: true },
        },
      },
    });

    return transactions.map((tx) => mapTransaction(tx, language));
  },
};
