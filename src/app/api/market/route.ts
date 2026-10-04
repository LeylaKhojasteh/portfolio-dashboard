import { marketRepository } from "@/lib/repositories/market.repository";
import { ok, serverError } from "@/lib/api/response";

export async function GET() {
  try {
    const data = await marketRepository.getLatestMarketIndicators();
    return ok(data);
  } catch {
    return serverError("Failed to fetch market indicators");
  }
}
