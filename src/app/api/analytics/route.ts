import { portfolioService } from "@/lib/services/portfolio.service";
import { ok } from "@/lib/api/response";
import { withPortfolio } from "@/lib/api/guard";
import { getAllocationSlices } from "@/lib/services/allocation-view.service";
import { translateLocation, type Language } from "@/lib/i18n/locations";
import { normalizeCurrency } from "@/lib/valuation";
import { isUsdtAssetName } from "@/lib/usdt";
import { computeTransactionValue } from "@/lib/transaction-value";
import { resolveCurrentRate } from "@/lib/fx/current";
import { getQuotes } from "@/lib/quotes/service";
import { cachedServer } from "@/lib/server-cache";

async function buildAnalytics(portfolioId: number, language: Language) {
    const [slices, recentActivity, recordedMarket, rateSnapshot] = await Promise.all([
      getAllocationSlices(portfolioId, language),
      portfolioService.getRecentActivity(portfolioId, 50, language),
      portfolioService.getMarketOverview(),
      // Current USD→Toman rate (Tabdeal live, recorded fallback).
      resolveCurrentRate(),
    ]);

    // Current BTC price from the live quote path; null when unavailable.
    let btcToUsd: number | null = null;
    try {
      const { quotes } = await getQuotes({ slugs: ["bitcoin"] });
      btcToUsd = quotes.find((quote) => quote.instrumentId === "bitcoin")?.price ?? null;
    } catch {
      btcToUsd = null;
    }

    return {
      allocation: slices,
      recentActivity: recentActivity.map((tx) => {
        const projection = computeTransactionValue({
          transactionType: tx.transactionType,
          quantity: tx.quantity,
          pricePerUnit: tx.pricePerUnit,
          fee: tx.fee,
          nativeCurrency: normalizeCurrency(tx.nativeCurrency),
          priceCurrency: normalizeCurrency(tx.priceCurrency),
          feeCurrency: normalizeCurrency(tx.feeCurrency),
          isExternal: tx.isExternal,
          quantityKind: tx.quantityKind,
          monetaryAmount: tx.monetaryAmount,
          isUsdt: isUsdtAssetName(tx.assetName),
        });
        return {
          id: tx.id,
          assetDisplayName: tx.assetDisplayName,
          location: translateLocation(tx.assetLocation, language),
          type: projection.kind ?? "TRANSFER",
          amount: projection.amount,
          value: projection.value,
          valueCurrency: projection.valueCurrency,
          date: tx.transactionDate
            ? tx.transactionDate.toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
        };
      }),
      marketOverview: {
        // Current rate and live BTC; gold has no live provider, so the recorded
        // indicator value is kept (and remains a dated, recorded figure).
        usdToToman: rateSnapshot.available ? rateSnapshot.rate : null,
        usdToTomanSource: rateSnapshot.source,
        usdToTomanStale: rateSnapshot.stale,
        btcToUsd,
        gold18ToToman: recordedMarket ? recordedMarket.gold18ToToman : null,
      },
    };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

  return withPortfolio(request, async ({ portfolioId }) => {
    const data = await cachedServer(`analytics:${portfolioId}:${language}`, () =>
      buildAnalytics(portfolioId, language),
    );
    return ok(data);
  });
}
