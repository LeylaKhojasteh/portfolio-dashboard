import { prisma } from "@/lib/prisma";
import { badRequest, conflict, notFoundError } from "@/lib/api/errors";
import { parseNewAssetInput, parseNewValuationInput } from "@/lib/asset-valuation-contract";
import { invalidateServerData } from "@/lib/server-cache";

/**
 * Manual asset valuation workflow. An asset (name/type/location/native_currency)
 * and its dated `asset_holdings` valuation are written together atomically. No
 * transaction, BUY, DEPOSIT or external cash flow is created.
 */
export async function createAssetWithValuation(
  portfolioId: number,
  raw: unknown,
): Promise<{ assetId: number }> {
  const input = parseNewAssetInput(raw);
  const result = await prisma.$transaction(async (tx) => {
    const asset = await tx.assets.create({
      data: {
        name: input.name,
        type: input.type,
        location: input.location,
        description: input.description,
        native_currency: input.currency,
        quote_symbol: input.quoteSymbol,
        portfolio_id: portfolioId,
      },
      select: { id: true },
    });
    await tx.asset_holdings.create({
      data: {
        asset_id: asset.id,
        record_date: input.valuationDate,
        amount: input.value,
        notes: input.notes,
      },
    });
    return { assetId: asset.id };
  });
  invalidateServerData();
  return result;
}

/** Records a new dated valuation for an existing owned asset. No duplicate asset. */
export async function recordAssetValuation(
  portfolioId: number,
  assetId: number,
  raw: unknown,
): Promise<{ holdingId: number }> {
  const input = parseNewValuationInput(raw);
  const result = await prisma.$transaction(async (tx) => {
    const asset = await tx.assets.findFirst({
      where: { id: assetId, portfolio_id: portfolioId },
      select: { id: true, native_currency: true },
    });
    if (!asset) throw notFoundError("Asset not found in this portfolio");

    // Never silently change the asset's currency: historical values depend on it.
    if (input.currency !== null && input.currency !== asset.native_currency) {
      throw badRequest("Valuation currency must match the asset's existing currency");
    }

    try {
      const holding = await tx.asset_holdings.create({
        data: {
          asset_id: assetId,
          record_date: input.valuationDate,
          amount: input.value,
          notes: input.notes,
        },
        select: { id: true },
      });
      return { holdingId: holding.id };
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        throw conflict("A valuation already exists for this asset on this date");
      }
      throw error;
    }
  });
  invalidateServerData();
  return result;
}
