import { ok } from "@/lib/api/response";
import { badRequest } from "@/lib/api/errors";
import { withPortfolio } from "@/lib/api/guard";
import { recordAssetValuation } from "@/lib/services/asset-management.service";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Authenticate/authorize before reading the id or the body.
  return withPortfolio(request, async ({ portfolioId }) => {
    const { id } = await params;
    const assetId = Number(id);
    if (!Number.isInteger(assetId) || assetId <= 0) throw badRequest("Invalid asset id");

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw badRequest("Invalid JSON body");
    }
    const result = await recordAssetValuation(portfolioId, assetId, body);
    return ok(result, 201);
  });
}
