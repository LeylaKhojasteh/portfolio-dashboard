import { assetRepository } from "@/lib/repositories/asset.repository";
import { ok, serverError } from "@/lib/api/response";
import type { Currency } from "@/types";
import { toPaletteKey } from "@/lib/chart-theme";

export async function GET() {
  try {
    const assets = await assetRepository.getAssetsWithLatestHolding();
    const totalValue = assets.reduce((sum, a) => sum + (a.latestHolding?.amount ?? 0), 0);

    const data = assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      displayName: asset.displayName,
      symbol: asset.type,
      quantity: null,
      nativeCurrency: asset.nativeCurrency as Currency,
      value: asset.latestHolding?.amount ?? 0,
      nativeValue: asset.latestHolding?.amount ?? 0,
      price: null,
      change24h: null,
      sparkline: [],
      allocation: totalValue > 0 ? ((asset.latestHolding?.amount ?? 0) / totalValue) * 100 : 0,
      paletteKey: toPaletteKey(asset.name),
    }));

    return ok(data);
  } catch {
    return serverError("Failed to fetch assets");
  }
}
