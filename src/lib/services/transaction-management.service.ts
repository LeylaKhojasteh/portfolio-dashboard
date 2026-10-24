import { prisma } from "@/lib/prisma";
import { conflict, notFoundError } from "@/lib/api/errors";
import {
  isExternalType,
  isTradeType,
  parseNewTransactionInput,
  type ParsedTransaction,
} from "@/lib/transaction-contract";
import { invalidateServerData } from "@/lib/server-cache";

/**
 * Maps the parsed contract to transaction columns. The execution/monetary
 * currency is the one the user selected (persisted), and `quantity_kind` records
 * whether `quantity` stores a monetary amount ("cash") or asset units
 * ("in-kind") so the meaning is never re-derived later.
 */
function buildWriteData(input: ParsedTransaction) {
  let quantity: string | null = null;
  let pricePerUnit: string | null = null;
  let quantityKind: string | null = null;

  if (isTradeType(input.type)) {
    quantity = input.units;
    pricePerUnit = input.unitPrice;
    quantityKind = "in-kind";
  } else if (isExternalType(input.type)) {
    if (input.unitPrice !== null && input.units !== null) {
      quantity = input.units; // in-kind: units derived from amount / price
      pricePerUnit = input.unitPrice;
      quantityKind = "in-kind";
    } else {
      quantity = input.monetaryAmount; // cash: amount in the selected currency
      quantityKind = "cash";
    }
  } else {
    quantity = input.units; // TRANSFER: asset units
    quantityKind = "in-kind";
  }

  return {
    asset_id: input.assetId,
    transaction_type: input.type,
    quantity,
    price_per_unit: pricePerUnit,
    price_currency: input.currency,
    // Fees are USD per the owner; blank fee stays null (unknown), 0 is explicit.
    fee: input.fee,
    fee_currency: input.fee !== null ? "USD" : null,
    is_external: isExternalType(input.type),
    quantity_kind: quantityKind,
    // Preserve the entered monetary principal exactly (never the rounded units).
    monetary_amount: isTradeType(input.type) || isExternalType(input.type) ? input.monetaryAmount : null,
    transaction_date: input.transactionDate,
    notes: input.notes,
    from_location: input.fromLocation,
    to_location: input.toLocation,
    to_asset_id: input.toAssetId,
  };
}

/** Creates one transaction; asset ownership is resolved server-side. */
export async function createTransaction(portfolioId: number, raw: unknown): Promise<{ id: number }> {
  const input = parseNewTransactionInput(raw);
  const result = await prisma.$transaction(async (tx) => {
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

    const created = await tx.transactions.create({ data: buildWriteData(input), select: { id: true } });
    return { id: created.id };
  });
  invalidateServerData();
  return result;
}

export async function updateTransaction(
  portfolioId: number,
  transactionId: number,
  raw: unknown,
): Promise<{ id: number }> {
  const input = parseNewTransactionInput(raw);
  const result = await prisma.$transaction(async (tx) => {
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

    await tx.transactions.update({ where: { id: transactionId }, data: buildWriteData(input) });
    return { id: transactionId };
  });
  invalidateServerData();
  return result;
}

export async function deleteTransaction(portfolioId: number, transactionId: number): Promise<{ id: number }> {
  const result = await prisma.$transaction(async (tx) => {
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
  invalidateServerData();
  return result;
}
