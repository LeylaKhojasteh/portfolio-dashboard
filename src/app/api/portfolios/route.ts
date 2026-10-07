import { withUser } from "@/lib/api/guard";
import { ok } from "@/lib/api/response";
import { createPortfolio, listPortfolios } from "@/lib/services/portfolio-management.service";

/** The caller's own portfolios only. */
export async function GET() {
  return withUser(async ({ userId }) => ok(await listPortfolios(userId)));
}

export async function POST(request: Request) {
  return withUser(async ({ userId }) => {
    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      // handled by normalizePortfolioName below
    }
    const created = await createPortfolio(userId, (body as { name?: unknown } | null)?.name);
    return ok(created, 201);
  });
}
