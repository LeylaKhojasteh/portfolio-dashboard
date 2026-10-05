import { portfolioService } from "@/lib/services/portfolio.service";
import { ok, serverError } from "@/lib/api/response";
import { ASSET_PALETTE, toPaletteKey } from "@/lib/chart-theme";
import { translateLocation, type Language } from "@/lib/i18n/locations";

interface AllocationSlice {
  id: string;
  assetId: number;
  /** Translated asset name only. */
  label: string;
  location: string;
  percentage: number;
  value: number;
  color: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

    const [allocation, recentActivity, marketOverview] = await Promise.all([
      portfolioService.getAssetAllocation(language),
      portfolioService.getRecentActivity(50, language),
      portfolioService.getMarketOverview(),
    ]);

    const totalValue = allocation.reduce((sum, a) => sum + a.valueUsd, 0);
    const slices: AllocationSlice[] = allocation.map((item) => {
      const paletteKey = toPaletteKey(item.name);
      const color = ASSET_PALETTE[paletteKey] ?? "#8c8474";
      return {
        id: paletteKey,
        assetId: item.assetId,
        label: item.displayName,
        location: item.location,
        percentage: totalValue > 0 ? (item.valueUsd / totalValue) * 100 : 0,
        value: item.valueUsd,
        color,
      };
    });

    return ok({
      allocation: slices,
      recentActivity: recentActivity.map((tx) => {
        const quantity = tx.quantity ?? 0;
        const pricePerUnit = tx.pricePerUnit ?? 0;
        const fee = tx.fee ?? 0;
        return {
          id: tx.id,
          assetDisplayName: tx.assetDisplayName,
          location: translateLocation(tx.assetLocation, language),
          type: tx.transactionType,
          amount: quantity,
          value: quantity * pricePerUnit - fee,
          date: tx.transactionDate
            ? tx.transactionDate.toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
        };
      }),
      marketOverview,
    });
  } catch {
    return serverError("Failed to fetch analytics data");
  }
}
