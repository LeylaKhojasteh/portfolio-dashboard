import { ok } from "@/lib/api/response";
import { withPortfolio } from "@/lib/api/guard";
import { getAllocationSnapshot } from "@/lib/services/allocation-view.service";
import { cachedServer } from "@/lib/server-cache";
import type { Language } from "@/lib/i18n/assets";

/** Allocation valued with the recorded FX rate of the latest valuation date. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

  return withPortfolio(request, async ({ portfolioId }) => {
    const snapshot = await cachedServer(
      `allocation-snapshot:${portfolioId}:${language}`,
      () => getAllocationSnapshot(portfolioId, language),
    );
    return ok(snapshot);
  });
}
