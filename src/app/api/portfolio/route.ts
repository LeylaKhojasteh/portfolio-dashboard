import { portfolioService } from "@/lib/services/portfolio.service";
import { ok, serverError } from "@/lib/api/response";

export async function GET() {
  try {
    const data = await portfolioService.getDashboardSummary();
    return ok(data);
  } catch {
    return serverError("Failed to fetch portfolio summary");
  }
}
