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
    const [holdings, marketIndicators] = await Promise.all([
      prisma.asset_holdings.findMany({
        orderBy: { record_date: "asc" },
        select: {
          asset_id: true,
          record_date: true,
          amount: true,
          assets: { select: { native_currency: true } },
        },
      }),
      prisma.market_indicators.findMany({
        orderBy: { indicator_date: "asc" },
        select: { indicator_date: true, usd_to_toman: true, btc_to_usd: true },
      }),
    ]);

    const latestMarket = marketIndicators[marketIndicators.length - 1];
    const usdToToman = latestMarket ? Number(latestMarket.usd_to_toman) : 0;

    const normalizeValue = (amount: number, nativeCurrency: string): number =>
      nativeCurrency.toUpperCase() === "USD" ? amount : usdToToman > 0 ? amount / usdToToman : 0;

    /* Holdings are per-asset snapshots: one row per (asset, record_date). */
    const perAsset = new Map<number, { date: string; amount: number; nativeCurrency: string }[]>();
    for (const h of holdings) {
      const entry = {
        date: h.record_date.toISOString().slice(0, 10),
        amount: Number(h.amount),
        nativeCurrency: h.assets?.native_currency ?? "USD",
      };
      const rows = perAsset.get(h.asset_id) ?? [];
      rows.push(entry);
      perAsset.set(h.asset_id, rows);
    }

    const allDates = [...new Set(holdings.map((h) => h.record_date.toISOString().slice(0, 10)))].sort();

    /*
     * Portfolio value on a given day = the sum of each asset's latest known
     * amount on or before that day (forward-filled), so the series does not
     * drop an asset that simply has no newer snapshot yet.
     */
    const portfolio: PortfolioPoint[] = allDates.map((date) => {
      let value = 0;
      for (const rows of perAsset.values()) {
        let latest: { amount: number; nativeCurrency: string } | null = null;
        for (const row of rows) {
          if (row.date > date) break;
          latest = row;
        }
        if (latest) value += normalizeValue(latest.amount, latest.nativeCurrency);
      }
      return { date, value, netFlow: 0 };
    });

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
        usdTomanRate: latestMarket ? Number(latestMarket.usd_to_toman) : 0,
        bitcoinPrice: latestMarket ? Number(latestMarket.btc_to_usd) : 0,
      },
    };

    return ok(data);
  } catch {
    return serverError("Failed to fetch performance data");
  }
}
