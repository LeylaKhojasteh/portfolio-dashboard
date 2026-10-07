import { assetRepository } from "@/lib/repositories/asset.repository";
import { ok } from "@/lib/api/response";
import { badRequest } from "@/lib/api/errors";
import { withPortfolio } from "@/lib/api/guard";
import { translateLocation, type Language } from "@/lib/i18n/locations";
import { toPaletteKey } from "@/lib/chart-theme";
import { computeAllocation } from "@/lib/valuation";
import { resolveCurrentRate } from "@/lib/fx/current";
import { createAssetWithValuation } from "@/lib/services/asset-management.service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

  return withPortfolio(request, async ({ portfolioId }) => {
    const [assets, rateSnapshot] = await Promise.all([
      assetRepository.getAssetsWithLatestHolding(portfolioId, language),
      resolveCurrentRate(),
    ]);

    // Same shared current FX snapshot as the portfolio/analytics endpoints.
    const usdToToman = rateSnapshot.available ? rateSnapshot.rate : 0;

    // One shared valuation pass — the same totals the portfolio and analytics
    // endpoints report, so every allocation percentage has the same basis.
    const valued = computeAllocation(
      assets.map((asset) => ({
        assetId: asset.id,
        nativeValue: asset.latestHolding ? asset.latestHolding.amount : null,
        nativeCurrency: asset.nativeCurrency,
      })),
      usdToToman,
    );
    const byId = new Map(assets.map((asset) => [asset.id, asset]));

    const data = valued.holdings.map((holding) => {
      const asset = byId.get(holding.assetId);
      return {
        id: holding.assetId,
        name: asset?.name ?? `Asset #${holding.assetId}`,
        displayName: asset?.displayName ?? asset?.name ?? `Asset #${holding.assetId}`,
        location: translateLocation(asset?.location ?? "", language),
        // Unknown currency stays null; never assumed USD.
        nativeCurrency: holding.nativeCurrency,
        value: holding.valueUsd,
        nativeValue: holding.nativeValue,
        price: null,
        change24h: null,
        sparkline: [] as number[],
        // Percentage of the convertible subtotal; null when this value is unknown.
        allocation: holding.weight,
        missing: holding.missing,
        paletteKey: toPaletteKey(asset?.name ?? ""),
        // Optional explicit Binance instrument for this asset, or null.
        quoteSymbol: asset?.quoteSymbol ?? null,
      };
    });

    return ok(data);
  });
}

export async function POST(request: Request) {
  // Authenticate/authorize before reading the body.
  return withPortfolio(request, async ({ portfolioId }) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw badRequest("Invalid JSON body");
    }
    const created = await createAssetWithValuation(portfolioId, body);
    return ok(created, 201);
  });
}
