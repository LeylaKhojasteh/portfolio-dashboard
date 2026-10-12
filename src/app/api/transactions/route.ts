import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api/response";
import { badRequest } from "@/lib/api/errors";
import { withPortfolio } from "@/lib/api/guard";
import { translateAssetName, type Language } from "@/lib/i18n/assets";
import { translateLocation } from "@/lib/i18n/locations";
import { normalizeCurrency } from "@/lib/valuation";
import { isUsdtAssetName } from "@/lib/usdt";
import { computeTransactionValue } from "@/lib/transaction-value";
import { createTransaction } from "@/lib/services/transaction-management.service";
import { NEW_TRANSACTION_TYPES, divideDecimals } from "@/lib/transaction-contract";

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

    // Destination asset names, resolved ONLY within this portfolio so a
    // to_asset_id pointing elsewhere can never leak another portfolio's asset.
    const toAssetIds = [
      ...new Set(transactions.map((tx) => tx.to_asset_id).filter((value): value is number => value !== null)),
    ];
    const scopedToAssets = toAssetIds.length
      ? await prisma.assets.findMany({
          where: { id: { in: toAssetIds }, portfolio_id: portfolioId },
          select: { id: true, name: true },
        })
      : [];
    const toAssetNames = new Map(scopedToAssets.map((asset) => [asset.id, asset.name]));

    const data = transactions.map((tx) => {
      const related = tx.assets_transactions_asset_idToassets;
      const isUsdt = isUsdtAssetName(related?.name);
      const storedMonetaryAmount = tx.monetary_amount != null ? Number(tx.monetary_amount) : null;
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
        monetaryAmount: storedMonetaryAmount,
        isUsdt,
      });
      const assetName = related?.name ?? `Asset #${tx.asset_id}`;
      const assetLocation = related?.location ?? "";

      // quantity_kind decides whether the stored quantity is a monetary amount
      // ("cash") or asset units ("in-kind"); unknown stays unknown. A stored
      // principal takes precedence so a rounded quantity never changes it.
      let monetaryAmount: string | null = null;
      let units: string | null = null;
      if (tx.monetary_amount != null) monetaryAmount = tx.monetary_amount.toString();
      if (tx.quantity != null) {
        if (tx.quantity_kind === "cash") {
          if (monetaryAmount === null) monetaryAmount = tx.quantity.toString();
          units = tx.price_per_unit != null ? divideDecimals(tx.quantity.toString(), tx.price_per_unit.toString()) : null;
        } else if (tx.quantity_kind === "in-kind") {
          units = tx.quantity.toString();
          if (monetaryAmount === null && tx.price_per_unit != null) monetaryAmount = tx.quantity.mul(tx.price_per_unit).toString();
        }
      }

      return {
        // Every stored transactions column (raw, precision-preserving).
        id: tx.id,
        assetId: tx.asset_id,
        transactionType: tx.transaction_type,
        quantity: tx.quantity != null ? tx.quantity.toString() : null,
        pricePerUnit: tx.price_per_unit != null ? tx.price_per_unit.toString() : null,
        fee: tx.fee != null ? tx.fee.toString() : null,
        transactionDate: tx.transaction_date ? tx.transaction_date.toISOString() : null,
        groupId: tx.group_id,
        notes: tx.notes,
        fromLocation: tx.from_location,
        toLocation: tx.to_location,
        toAssetId: tx.to_asset_id,
        priceCurrency: tx.price_currency,
        feeCurrency: tx.fee_currency,
        isExternal: tx.is_external,
        quantityKind: tx.quantity_kind,
        // Related display fields (asset_id name is scoped by the query).
        asset: assetName,
        assetDisplayName: translateAssetName(assetName, language),
        location: translateLocation(assetLocation, language),
        assetCurrency: tx.assets_transactions_asset_idToassets?.native_currency ?? null,
        toAssetName: tx.to_asset_id != null ? toAssetNames.get(tx.to_asset_id) ?? null : null,
        // Derived monetary projection (separate from the stored columns).
        monetaryAmount,
        units,
        type: projection.kind ?? "TRANSFER",
        amount: projection.amount,
        value: projection.value,
        valueCurrency: projection.valueCurrency,
        date: tx.transaction_date
          ? tx.transaction_date.toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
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
