import { assetRepository } from "@/lib/repositories/asset.repository";
import { ok, serverError } from "@/lib/api/response";

export async function GET() {
  try {
    const data = await assetRepository.getAssetsWithLatestHolding();
    return ok(data);
  } catch {
    return serverError("Failed to fetch assets");
  }
}
