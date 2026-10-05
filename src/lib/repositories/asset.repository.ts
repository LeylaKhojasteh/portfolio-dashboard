import { prisma } from "@/lib/prisma";
import type { AssetDto, AssetWithLatestHoldingDto } from "@/lib/dto/asset.dto";
import { translateAssetName } from "@/lib/i18n/assets";

export const assetRepository = {
  async getAllAssets(language: "EN" | "FA" = "EN"): Promise<AssetDto[]> {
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

    const nameCount = new Map<string, number>();
    for (const asset of assets) {
      nameCount.set(asset.name, (nameCount.get(asset.name) ?? 0) + 1);
    }

    return assets.map((asset) => {
      const translatedName = translateAssetName(asset.name, language);
      const displayName = nameCount.get(asset.name) === 1
        ? translatedName
        : `${translatedName} (${asset.location})`;

      return {
        id: asset.id,
        name: asset.name,
        type: asset.type,
        location: asset.location,
        description: asset.description,
        nativeCurrency: asset.native_currency,
        displayName,
      };
    });
  },

  async getAssetById(id: number, language: "EN" | "FA" = "EN"): Promise<AssetDto | null> {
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

    const translatedName = translateAssetName(asset.name, language);
    const displayName = asset.location ? `${translatedName} (${asset.location})` : translatedName;

    return {
      id: asset.id,
      name: asset.name,
      type: asset.type,
      location: asset.location,
      description: asset.description,
      nativeCurrency: asset.native_currency,
      displayName,
    };
  },

  async getAssetsWithLatestHolding(language: "EN" | "FA" = "EN"): Promise<AssetWithLatestHoldingDto[]> {
    const assets = await prisma.assets.findMany({
      include: {
        asset_holdings: {
          orderBy: { record_date: "desc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });

    const nameCount = new Map<string, number>();
    for (const asset of assets) {
      nameCount.set(asset.name, (nameCount.get(asset.name) ?? 0) + 1);
    }

    return assets.map((asset) => {
      const translatedName = translateAssetName(asset.name, language);
      const displayName = nameCount.get(asset.name) === 1
        ? translatedName
        : `${translatedName} (${asset.location})`;

      return {
        id: asset.id,
        name: asset.name,
        type: asset.type,
        location: asset.location,
        description: asset.description,
        nativeCurrency: asset.native_currency,
        displayName,
        latestHolding: asset.asset_holdings[0]
          ? {
              recordDate: asset.asset_holdings[0].record_date,
              amount: Number(asset.asset_holdings[0].amount),
              notes: asset.asset_holdings[0].notes,
            }
          : null,
      };
    });
  },
};
