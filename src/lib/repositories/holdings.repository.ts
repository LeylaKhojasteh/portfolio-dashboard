import { prisma } from "@/lib/prisma";
import { toDateOnly } from "@/lib/date";

export interface HoldingRow {
  assetId: number;
  /** Calendar date (`yyyy-mm-dd`) of the holding record, as stored. */
  recordDate: string;
  /** Recorded monetary value in `nativeCurrency` — never a quantity. */
  amount: number;
  /** Raw valuation currency, or null when unknown (never assumed USD). */
  nativeCurrency: string | null;
}

export const holdingsRepository = {
  async getAllHoldings(portfolioId: number): Promise<HoldingRow[]> {
    const rows = await prisma.asset_holdings.findMany({
      // Scoped through the asset's portfolio so no other user's holdings leak.
      where: { assets: { portfolio_id: portfolioId } },
      orderBy: [{ record_date: "asc" }, { asset_id: "asc" }],
      select: {
        asset_id: true,
        record_date: true,
        amount: true,
        assets: { select: { native_currency: true } },
      },
    });

    return rows.map((row) => ({
      assetId: row.asset_id,
      recordDate: toDateOnly(row.record_date),
      amount: Number(row.amount),
      nativeCurrency: row.assets?.native_currency ?? null,
    }));
  },
};
