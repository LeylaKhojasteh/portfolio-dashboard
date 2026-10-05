import { prisma } from "@/lib/prisma";
import type { TransactionDto } from "@/lib/dto/transaction.dto";
import { getAssetDisplayName } from "@/lib/i18n/assets";

export const transactionRepository = {
  async getRecentTransactions(limit = 50, language: "EN" | "FA" = "EN"): Promise<TransactionDto[]> {
    const transactions = await prisma.transactions.findMany({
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
        assets_transactions_asset_idToassets: {
          select: { name: true, location: true },
        },
      },
    });

    return transactions.map((tx) => {
      const assetName = tx.assets_transactions_asset_idToassets?.name ?? `Asset #${tx.asset_id}`;
      const assetLocation = tx.assets_transactions_asset_idToassets?.location ?? "";
      return {
        id: tx.id,
        assetId: tx.asset_id,
        asset: assetName,
        assetDisplayName: getAssetDisplayName(assetName, assetLocation, language),
        transactionType: tx.transaction_type,
        quantity: tx.quantity ? Number(tx.quantity) : null,
        pricePerUnit: tx.price_per_unit ? Number(tx.price_per_unit) : null,
        fee: tx.fee ? Number(tx.fee) : null,
        transactionDate: tx.transaction_date,
        groupId: tx.group_id,
        notes: tx.notes,
        fromLocation: tx.from_location,
        toLocation: tx.to_location,
        toAssetId: tx.to_asset_id,
      };
    });
  },

  async getTransactionsByAsset(assetId: number, language: "EN" | "FA" = "EN"): Promise<TransactionDto[]> {
    const transactions = await prisma.transactions.findMany({
      where: { asset_id: assetId },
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
        assets_transactions_asset_idToassets: {
          select: { name: true, location: true },
        },
      },
    });

    return transactions.map((tx) => {
      const assetName = tx.assets_transactions_asset_idToassets?.name ?? `Asset #${tx.asset_id}`;
      const assetLocation = tx.assets_transactions_asset_idToassets?.location ?? "";
      return {
        id: tx.id,
        assetId: tx.asset_id,
        asset: assetName,
        assetDisplayName: getAssetDisplayName(assetName, assetLocation, language),
        transactionType: tx.transaction_type,
        quantity: tx.quantity ? Number(tx.quantity) : null,
        pricePerUnit: tx.price_per_unit ? Number(tx.price_per_unit) : null,
        fee: tx.fee ? Number(tx.fee) : null,
        transactionDate: tx.transaction_date,
        groupId: tx.group_id,
        notes: tx.notes,
        fromLocation: tx.from_location,
        toLocation: tx.to_location,
        toAssetId: tx.to_asset_id,
      };
    });
  },
};
