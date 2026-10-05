import { assetRepository } from "@/lib/repositories/asset.repository";
import { marketRepository } from "@/lib/repositories/market.repository";
import { ok, serverError } from "@/lib/api/response";
import { translateLocation, type Language } from "@/lib/i18n/locations";
import { toPaletteKey } from "@/lib/chart-theme";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

    const [assets, latestMarket] = await Promise.all([
      assetRepository.getAssetsWithLatestHolding(language),
      marketRepository.getLatestMarketIndicators(),
    ]);

    const usdToToman = latestMarket ? latestMarket.usdToToman : 0;

    const rows = assets.map((asset) => {
      const amount = asset.latestHolding?.amount ?? 0;
      const isUsdNative = asset.nativeCurrency.toUpperCase() === "USD";
      const valueUsd = isUsdNative
        ? amount
        : usdToToman > 0
          ? amount / usdToToman
          : 0;

      return {
        asset,
        valueUsd,
        nativeValue: amount,
      };
    });

    const totalValueUsd = rows.reduce((sum, row) => sum + row.valueUsd, 0);

    const data = rows.map(({ asset, valueUsd, nativeValue }) => ({
      id: asset.id,
      name: asset.name,
      displayName: asset.displayName,
      location: translateLocation(asset.location, language),
      nativeCurrency: asset.nativeCurrency,
      value: valueUsd,
      nativeValue,
      price: null,
      change24h: null,
      sparkline: [] as number[],
      allocation: totalValueUsd > 0 ? (valueUsd / totalValueUsd) * 100 : 0,
      paletteKey: toPaletteKey(asset.name),
    }));

    return ok(data);
  } catch {
    return serverError("Failed to fetch assets");
  }
}
