import { portfolioService } from "@/lib/services/portfolio.service";
import { ok, serverError } from "@/lib/api/response";
import { ASSET_PALETTE, toPaletteKey } from "@/lib/chart-theme";

interface AllocationSlice {
  id: string;
  assetId: number;
  label: string;
  displayName: string;
  percentage: number;
  value: number;
  color: string;
}

export async function GET() {
  try {
    const [allocation, recentActivity, marketOverview] = await Promise.all([
      portfolioService.getAssetAllocation(),
      portfolioService.getRecentActivity(50),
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
        displayName: item.displayName,
        percentage: totalValue > 0 ? (item.valueUsd / totalValue) * 100 : 0,
        value: item.valueUsd,
        color,
      };
    });

    return ok({
      allocation: slices,
      recentActivity,
      marketOverview,
    });
  } catch {
    return serverError("Failed to fetch analytics data");
  }
}
