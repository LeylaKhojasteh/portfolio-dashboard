import { ok } from "@/lib/api/response";
import { withPortfolio } from "@/lib/api/guard";
import { getAllocationSlices } from "@/lib/services/allocation-view.service";
import { cachedServer } from "@/lib/server-cache";
import type { Language } from "@/lib/i18n/assets";

/**
 * Lightweight allocation-only endpoint. The two dashboard allocation cards
 * need nothing else, so they should not pay for recent activity, market data
 * or the BTC quote that /api/analytics assembles for the Analytics page.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

  return withPortfolio(request, async ({ portfolioId }) => {
    const slices = await cachedServer(`allocation:${portfolioId}:${language}`, () =>
      getAllocationSlices(portfolioId, language),
    );
    return ok(slices);
  });
}
