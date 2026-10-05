import { prisma } from "@/lib/prisma";
import { ok, serverError } from "@/lib/api/response";

interface PortfolioPoint {
  date: string;
  value: number;
  netFlow: number;
}

interface SeriesResponse {
  portfolio: PortfolioPoint[];
  btc: number[];
  rates: number[];
  kpiCards: {
    portfolioValueUsd: number;
    portfolioValueToman: number;
    monthlyGrowth: number | null;
    monthlyPnl: number | null;
    usdTomanRate: number;
    bitcoinPrice: number;
  };
}

export async function GET() {
  try {
    const [
      holdings,
      marketIndicators,
    ] = await Promise.all([
      prisma.asset_holdings.findMany({
        orderBy: { record_date: "asc" },
        select: { record_date: true, amount: true, assets: { select: { native_currency: true } } },
      }),
      prisma.market_indicators.findMany({
        orderBy: { indicator_date: "asc" },
        select: { indicator_date: true, usd_to_toman: true, btc_to_usd: true },
      }),
    ]);

    const latestMarket = marketIndicators[marketIndicators.length - 1];
    const usdToToman = latestMarket ? Number(latestMarket.usd_to_toman) : 0;

    const USD_NATIVE_CURRENCIES = new Set(["USD", "EUR", "BTC", "ETH", "TAO", "TON", "SUI", "USDT"]);
    const TOMAN_NATIVE_CURRENCIES = new Set(["GOLD", "FULL_COIN", "HALF_COIN", "QUARTER_COIN", "STOCK"]);

    function normalizeValue(amount: number, nativeCurrency: string): number {
      const upper = nativeCurrency.toUpperCase();
      if (USD_NATIVE_CURRENCIES.has(upper)) {
        return amount;
      } else if (TOMAN_NATIVE_CURRENCIES.has(upper)) {
        return usdToToman > 0 ? amount / usdToToman : 0;
      }
      return usdToToman > 0 ? amount / usdToToman : 0;
    }

    const portfolioByDate = new Map<string, number>();
    for (const h of holdings) {
      const dateStr = h.record_date.toISOString().slice(0, 10);
      const nativeCurrency = h.assets?.native_currency ?? "USD";
      const normalizedValue = normalizeValue(Number(h.amount), nativeCurrency);
      portfolioByDate.set(dateStr, (portfolioByDate.get(dateStr) ?? 0) + normalizedValue);
    }

    const portfolio: PortfolioPoint[] = Array.from(portfolioByDate.entries()).map(([date, value]) => ({
      date,
      value,
      netFlow: 0,
    }));

    const btc = marketIndicators.map((m) => Number(m.btc_to_usd));
    const rates = marketIndicators.map((m) => Number(m.usd_to_toman));

    const totalValue = portfolio[portfolio.length - 1]?.value ?? 0;
    const latestRate = latestMarket ? Number(latestMarket.usd_to_toman) : 0;
    const portfolioValueToman = totalValue * latestRate;

    let monthlyGrowth: number | null = null;
    let monthlyPnl: number | null = null;
    if (portfolio.length >= 2) {
      const last = portfolio[portfolio.length - 1].value;
      const prev = portfolio[portfolio.length - 2]?.value ?? last;
      monthlyPnl = last - prev;
      if (prev !== 0) {
        monthlyGrowth = ((last - prev) / Math.abs(prev)) * 100;
      }
    }

    const data: SeriesResponse = {
      portfolio,
      btc,
      rates,
      kpiCards: {
        portfolioValueUsd: totalValue,
        portfolioValueToman,
        monthlyGrowth,
        monthlyPnl,
        usdTomanRate: latestMarket?.usd_to_toman ? Number(latestMarket.usd_to_toman) : 0,
        bitcoinPrice: latestMarket?.btc_to_usd ? Number(latestMarket.btc_to_usd) : 0,
      },
    };

    return ok(data);
  } catch {
    return serverError("Failed to fetch performance data");
  }
}
