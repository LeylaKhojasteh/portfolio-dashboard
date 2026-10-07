import { marketRepository } from "@/lib/repositories/market.repository";
import { publicOk, serverError } from "@/lib/api/response";

/** Shared market indicators: no user data, safe to serve without a session. */
export async function GET() {
  try {
    return publicOk(await marketRepository.getLatestMarketIndicators());
  } catch {
    return serverError("Failed to fetch market indicators");
  }
}
