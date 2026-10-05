import { prisma } from "@/lib/prisma";
import { ok, serverError } from "@/lib/api/response";
import { ApiError, badRequest } from "@/lib/api/errors";
import { translateAssetName, type Language } from "@/lib/i18n/assets";
import { translateLocation } from "@/lib/i18n/locations";

type TransactionRow = {
  id: number;
  asset: string;
  assetDisplayName: string;
  location: string;
  type: "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";
  amount: number;
  value: number;
  date: string;
};

function mapType(raw: string): TransactionRow["type"] {
  const upper = raw.toUpperCase();
  if (["BUY", "SELL", "TRANSFER", "DEPOSIT", "WITHDRAW"].includes(upper)) {
    return upper as TransactionRow["type"];
  }
  return "TRANSFER";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get("limit");
    const assetIdParam = searchParams.get("assetId");
    const langParam = searchParams.get("lang");
    const language: Language = langParam === "FA" ? "FA" : "EN";

    const limit = limitParam ? Number(limitParam) : undefined;
    const assetId = assetIdParam ? Number(assetIdParam) : undefined;

    if (limitParam && Number.isNaN(limit)) {
      throw badRequest("Invalid limit");
    }
    if (assetIdParam && Number.isNaN(assetId)) {
      throw badRequest("Invalid assetId");
    }

    const where = assetId !== undefined ? { asset_id: assetId } : undefined;

    const transactions = await prisma.transactions.findMany({
      where,
      orderBy: { transaction_date: "desc" },
      take: limit ?? 50,
      include: {
        assets_transactions_asset_idToassets: {
          select: { name: true, location: true },
        },
      },
    });

    const data: TransactionRow[] = transactions.map((tx) => {
      const quantity = tx.quantity ? Number(tx.quantity) : 0;
      const pricePerUnit = tx.price_per_unit ? Number(tx.price_per_unit) : 0;
      const fee = tx.fee ? Number(tx.fee) : 0;
      const value = quantity * pricePerUnit - fee;
      const assetName = tx.assets_transactions_asset_idToassets?.name ?? `Asset #${tx.asset_id}`;
      const assetLocation = tx.assets_transactions_asset_idToassets?.location ?? "";

      return {
        id: tx.id,
        asset: assetName,
        assetDisplayName: translateAssetName(assetName, language),
        location: translateLocation(assetLocation, language),
        type: mapType(tx.transaction_type),
        amount: quantity,
        value,
        date: tx.transaction_date ? tx.transaction_date.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      };
    });

    return ok(data);
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ ok: false, message: error.message }, { status: error.status });
    }
    return serverError("Failed to fetch transactions");
  }
}
