import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api/response";
import { badRequest } from "@/lib/api/errors";
import { withPortfolio } from "@/lib/api/guard";
import { translateAssetName, type Language } from "@/lib/i18n/assets";
import { translateLocation } from "@/lib/i18n/locations";
import { normalizeCurrency } from "@/lib/valuation";
import { computeTransactionValue } from "@/lib/transaction-value";
import { createTransaction } from "@/lib/services/transaction-management.service";
import { NEW_TRANSACTION_TYPES } from "@/lib/transaction-contract";

const MAX_LIMIT = 200;

function boundedInt(raw: string | null, fallback: number, min: number, max: number, field: string): number {
  if (raw === null || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw badRequest(`${field} must be an integer between ${min} and ${max}`);
  }
  return value;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  return withPortfolio(request, async ({ portfolioId }) => {
    const limit = boundedInt(searchParams.get("limit"), 50, 1, MAX_LIMIT, "limit");
    const offset = boundedInt(searchParams.get("offset"), 0, 0, 1_000_000, "offset");
    const typeParam = searchParams.get("type");
    const language: Language = searchParams.get("lang") === "FA" ? "FA" : "EN";

    if (typeParam && !NEW_TRANSACTION_TYPES.includes(typeParam.toUpperCase() as never)) {
      throw badRequest("Unsupported transaction type filter");
    }

    const transactions = await prisma.transactions.findMany({
      where: {
        assets_transactions_asset_idToassets: { portfolio_id: portfolioId },
        ...(typeParam ? { transaction_type: typeParam.toUpperCase() } : {}),
      },
      orderBy: [{ transaction_date: "desc" }, { id: "desc" }],
      skip: offset,
      take: limit,
      include: {
        assets_transactions_asset_idToassets: {
          select: { name: true, location: true, native_currency: true },
        },
      },
    });

    const data = transactions.map((tx) => {
      const related = tx.assets_transactions_asset_idToassets;
      const projection = computeTransactionValue({
        transactionType: tx.transaction_type,
        quantity: tx.quantity != null ? Number(tx.quantity) : null,
        pricePerUnit: tx.price_per_unit != null ? Number(tx.price_per_unit) : null,
        fee: tx.fee != null ? Number(tx.fee) : null,
        nativeCurrency: normalizeCurrency(related?.native_currency),
        priceCurrency: normalizeCurrency(tx.price_currency),
        feeCurrency: normalizeCurrency(tx.fee_currency),
        isExternal: tx.is_external,
        quantityKind: tx.quantity_kind,
      });
      const assetName = related?.name ?? `Asset #${tx.asset_id}`;
      const assetLocation = related?.location ?? "";

      return {
        id: tx.id,
        assetId: tx.asset_id,
        asset: assetName,
        assetDisplayName: translateAssetName(assetName, language),
        location: translateLocation(assetLocation, language),
        type: projection.kind ?? "TRANSFER",
        amount: projection.amount,
        value: projection.value,
        valueCurrency: projection.valueCurrency,
        date: tx.transaction_date
          ? tx.transaction_date.toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        // Raw fields for editing (decimal strings preserve precision).
        quantity: tx.quantity != null ? tx.quantity.toString() : null,
        pricePerUnit: tx.price_per_unit != null ? tx.price_per_unit.toString() : null,
        priceCurrency: tx.price_currency,
        fee: tx.fee != null ? tx.fee.toString() : null,
        feeCurrency: tx.fee_currency,
        isExternal: tx.is_external,
        quantityKind: tx.quantity_kind,
        fromLocation: tx.from_location,
        toLocation: tx.to_location,
        toAssetId: tx.to_asset_id,
      };
    });

    return ok(data);
  });
}

export async function POST(request: Request) {
  // Authenticate and authorize BEFORE reading or validating the body, so an
  // unauthenticated request is 401 even with a malformed payload.
  return withPortfolio(request, async ({ portfolioId }) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw badRequest("Invalid JSON body");
    }
    const created = await createTransaction(portfolioId, body);
    return ok(created, 201);
  });
}
