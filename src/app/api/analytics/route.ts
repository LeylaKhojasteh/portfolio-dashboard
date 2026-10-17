import { portfolioService } from "@/lib/services/portfolio.service";
import { ok } from "@/lib/api/response";
import { withPortfolio } from "@/lib/api/guard";
import { ASSET_PALETTE, toPaletteKey } from "@/lib/chart-theme";
import { translateLocation, type Language } from "@/lib/i18n/locations";
import { normalizeCurrency } from "@/lib/valuation";
import { isUsdtAssetName } from "@/lib/usdt";
import { computeTransactionValue } from "@/lib/transaction-value";
import { resolveCurrentRate } from "@/lib/fx/current";
import { getQuotes } from "@/lib/quotes/service";

interface AllocationSlice {
  id: string;
  assetId: number;
  /** Translated asset name only. */
  label: string;
  location: string;
  percentage: number;
  value: number;
  color: string;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

  return withPortfolio(request, async ({ portfolioId }) => {
    const [allocation, recentActivity, recordedMarket, rateSnapshot] = await Promise.all([
      portfolioService.getAssetAllocation(portfolioId, language),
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

    // Percentages come straight from the shared valuation, so the donut, the
    // bars and the assets table can never disagree on the basis. Assets whose
    // value is unknown are omitted rather than plotted as a fabricated zero.
    const slices: AllocationSlice[] = allocation
      .filter((item) => item.valueUsd !== null && item.weight !== null)
      .map((item) => {
        const paletteKey = toPaletteKey(item.name);
        const color = ASSET_PALETTE[paletteKey] ?? "#8c8474";
        return {
          id: paletteKey,
          assetId: item.assetId,
          label: item.displayName,
          location: item.location,
          percentage: item.weight as number,
          value: item.valueUsd as number,
          color,
        };
      });

    return ok({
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
    });
  });
}
