import { prisma } from "@/lib/prisma";
import { conflict, notFoundError } from "@/lib/api/errors";
import { parseTransactionInput, type NormalizedTransaction } from "@/lib/transaction-contract";

/** Maps the validated contract to transaction columns. */
function toWriteData(input: NormalizedTransaction) {
  return {
    asset_id: input.assetId,
    transaction_type: input.type,
    quantity: input.quantity,
    price_per_unit: input.pricePerUnit,
    price_currency: input.priceCurrency,
    fee: input.fee,
    fee_currency: input.feeCurrency,
    is_external: input.isExternal,
    quantity_kind: input.quantityKind,
    transaction_date: input.transactionDate,
    from_location: input.fromLocation,
    to_location: input.toLocation,
    to_asset_id: input.toAssetId,
  };
}

/**
 * Transaction mutations. Every referenced asset (source and destination) is
 * proven to belong to the portfolio inside the same atomic transaction, so a
 * foreign assetId can never be written. Each call is a single atomic unit.
 */
export async function createTransaction(portfolioId: number, raw: unknown): Promise<{ id: number }> {
  const input = parseTransactionInput(raw);
  return prisma.$transaction(async (tx) => {
    const asset = await tx.assets.findFirst({
      where: { id: input.assetId, portfolio_id: portfolioId },
      select: { id: true },
    });
    if (!asset) throw notFoundError("Asset not found in this portfolio");

    if (input.toAssetId !== null) {
      const destination = await tx.assets.findFirst({
        where: { id: input.toAssetId, portfolio_id: portfolioId },
        select: { id: true },
      });
      if (!destination) throw notFoundError("Destination asset not found in this portfolio");
    }

    const created = await tx.transactions.create({ data: toWriteData(input), select: { id: true } });
    return { id: created.id };
  });
}

export async function updateTransaction(
  portfolioId: number,
  transactionId: number,
  raw: unknown,
): Promise<{ id: number }> {
  const input = parseTransactionInput(raw);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.transactions.findFirst({
      where: { id: transactionId, assets_transactions_asset_idToassets: { portfolio_id: portfolioId } },
      select: { id: true, group_id: true },
    });
    if (!existing) throw notFoundError("Transaction not found");
    if (existing.group_id !== null) {
      throw conflict(
        "This transaction belongs to a group; editing grouped transactions individually is not supported.",
      );
    }

    const asset = await tx.assets.findFirst({
      where: { id: input.assetId, portfolio_id: portfolioId },
      select: { id: true },
    });
    if (!asset) throw notFoundError("Asset not found in this portfolio");

    if (input.toAssetId !== null) {
      const destination = await tx.assets.findFirst({
        where: { id: input.toAssetId, portfolio_id: portfolioId },
        select: { id: true },
      });
      if (!destination) throw notFoundError("Destination asset not found in this portfolio");
    }

    await tx.transactions.update({ where: { id: transactionId }, data: toWriteData(input) });
    return { id: transactionId };
  });
}

export async function deleteTransaction(portfolioId: number, transactionId: number): Promise<{ id: number }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.transactions.findFirst({
      where: { id: transactionId, assets_transactions_asset_idToassets: { portfolio_id: portfolioId } },
      select: { id: true, group_id: true },
    });
    if (!existing) throw notFoundError("Transaction not found");
    if (existing.group_id !== null) {
      throw conflict(
        "This transaction belongs to a group; deleting grouped transactions individually is not supported.",
      );
    }

    await tx.transactions.delete({ where: { id: transactionId } });
    return { id: transactionId };
  });
}
