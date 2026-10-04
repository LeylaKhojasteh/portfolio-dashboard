import { transactionRepository } from "@/lib/repositories/transaction.repository";
import { ok, serverError } from "@/lib/api/response";
import { ApiError, badRequest } from "@/lib/api/errors";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get("limit");
    const assetIdParam = searchParams.get("assetId");

    const limit = limitParam ? Number(limitParam) : undefined;
    const assetId = assetIdParam ? Number(assetIdParam) : undefined;

    if (limitParam && Number.isNaN(limit)) {
      throw badRequest("Invalid limit");
    }
    if (assetIdParam && Number.isNaN(assetId)) {
      throw badRequest("Invalid assetId");
    }

    const data =
      assetId !== undefined
        ? await transactionRepository.getTransactionsByAsset(assetId)
        : await transactionRepository.getRecentTransactions(limit ?? 50);

    return ok(data);
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ ok: false, message: error.message }, { status: error.status });
    }
    return serverError("Failed to fetch transactions");
  }
}
