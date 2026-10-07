import { prisma } from "@/lib/prisma";
import type { AssetDto, AssetWithLatestHoldingDto } from "@/lib/dto/asset.dto";
import { translateAssetName, type Language } from "@/lib/i18n/assets";

export const assetRepository = {
  async getAllAssets(portfolioId: number, language: Language = "EN"): Promise<AssetDto[]> {
    const assets = await prisma.assets.findMany({
      where: { portfolio_id: portfolioId },
      select: {
        id: true,
        name: true,
        type: true,
        location: true,
        description: true,
        native_currency: true,
        quote_symbol: true,
      },
      orderBy: { name: "asc" },
    });

    return assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      type: asset.type,
      location: asset.location,
      description: asset.description,
      nativeCurrency: asset.native_currency,
      displayName: translateAssetName(asset.name, language),
      quoteSymbol: asset.quote_symbol,
    }));
  },

  async getAssetById(id: number, portfolioId: number, language: Language = "EN"): Promise<AssetDto | null> {
    const asset = await prisma.assets.findFirst({
      where: { id, portfolio_id: portfolioId },
      select: {
        id: true,
        name: true,
        type: true,
        location: true,
        description: true,
        native_currency: true,
        quote_symbol: true,
      },
    });

    if (!asset) return null;

    return {
      id: asset.id,
      name: asset.name,
      type: asset.type,
      location: asset.location,
      description: asset.description,
      nativeCurrency: asset.native_currency,
      displayName: translateAssetName(asset.name, language),
      quoteSymbol: asset.quote_symbol,
    };
  },

  async getAssetsWithLatestHolding(
    portfolioId: number,
    language: Language = "EN",
  ): Promise<AssetWithLatestHoldingDto[]> {
    const assets = await prisma.assets.findMany({
      where: { portfolio_id: portfolioId },
      include: {
        asset_holdings: {
          orderBy: { record_date: "desc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });

    return assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      type: asset.type,
      location: asset.location,
      description: asset.description,
      nativeCurrency: asset.native_currency,
      displayName: translateAssetName(asset.name, language),
      quoteSymbol: asset.quote_symbol,
      latestHolding: asset.asset_holdings[0]
        ? {
            recordDate: asset.asset_holdings[0].record_date,
            amount: Number(asset.asset_holdings[0].amount),
            notes: asset.asset_holdings[0].notes,
          }
        : null,
    }));
  },
};
