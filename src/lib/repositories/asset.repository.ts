import { prisma } from "@/lib/prisma";
import type { AssetDto, AssetWithLatestHoldingDto } from "@/lib/dto/asset.dto";

export const assetRepository = {
  async getAllAssets(): Promise<AssetDto[]> {
    const assets = await prisma.assets.findMany({
      select: {
        id: true,
        name: true,
        type: true,
        location: true,
        description: true,
        native_currency: true,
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
    }));
  },

  async getAssetById(id: number): Promise<AssetDto | null> {
    const asset = await prisma.assets.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        type: true,
        location: true,
        description: true,
        native_currency: true,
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
    };
  },

  async getAssetsWithLatestHolding(): Promise<AssetWithLatestHoldingDto[]> {
    const assets = await prisma.assets.findMany({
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
