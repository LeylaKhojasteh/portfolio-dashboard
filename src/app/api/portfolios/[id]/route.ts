import { withUser } from "@/lib/api/guard";
import { ok } from "@/lib/api/response";
import { badRequest, notFoundError } from "@/lib/api/errors";
import { renamePortfolio } from "@/lib/services/portfolio-management.service";

/** Renames only a portfolio owned by the caller; otherwise 404. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return withUser(async ({ userId }) => {
    const portfolioId = Number(id);
    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
      throw badRequest("Invalid portfolio id");
    }
    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      // handled by normalizePortfolioName below
    }
    const updated = await renamePortfolio(userId, portfolioId, (body as { name?: unknown } | null)?.name);
    if (!updated) throw notFoundError("Portfolio not found");
    return ok(updated);
  });
}
