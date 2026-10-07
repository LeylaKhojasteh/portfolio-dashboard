import { withPortfolio } from "@/lib/api/guard";
import { portfolioService } from "@/lib/services/portfolio.service";
import { ok } from "@/lib/api/response";

export async function GET(request: Request) {
  return withPortfolio(request, async ({ portfolioId }) =>
    ok(await portfolioService.getDashboardSummary(portfolioId)),
  );
}
