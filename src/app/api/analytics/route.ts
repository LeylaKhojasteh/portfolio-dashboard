import { portfolioService } from "@/lib/services/portfolio.service";
import { ok, serverError } from "@/lib/api/response";

export async function GET() {
  try {
    const [allocation, recentActivity, marketOverview] = await Promise.all([
      portfolioService.getAssetAllocation(),
      portfolioService.getRecentActivity(50),
      portfolioService.getMarketOverview(),
    ]);

    return ok({
      allocation,
      recentActivity,
      marketOverview,
    });
  } catch {
    return serverError("Failed to fetch analytics data");
  }
}
