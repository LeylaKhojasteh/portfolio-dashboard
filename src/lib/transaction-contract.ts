import { badRequest } from "./api/errors.ts";

/**
 * Explicit contract for NEW transactions. Values are validated and normalised to
 * decimal STRINGS so precision is never lost through JS floating point.
 *
 * Quantities are units of `asset_id` (the asset's own unit). `price_per_unit`
 * is the price of one unit in `price_currency`. Legacy rows never used these
 * fields, so they stay NULL and are not reinterpreted.
 */

export type NewTransactionType = "BUY" | "SELL" | "DEPOSIT" | "WITHDRAW" | "TRANSFER";

export const NEW_TRANSACTION_TYPES: NewTransactionType[] = [
  "BUY",
  "SELL",
  "DEPOSIT",
  "WITHDRAW",
  "TRANSFER",
];

export const SUPPORTED_CURRENCIES = ["USD", "TOMAN"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

const QUANTITY_DECIMALS = 8;
const PRICE_DECIMALS = 4;
const FEE_DECIMALS = 2;

export function isTradeType(type: NewTransactionType): boolean {
  return type === "BUY" || type === "SELL";
}

/** DEPOSIT/WITHDRAW cross the portfolio boundary; trades/transfers do not. */
export function isExternalType(type: NewTransactionType): boolean {
  return type === "DEPOSIT" || type === "WITHDRAW";
}

export type QuantityKind = "cash" | "in-kind";

export interface NormalizedTransaction {
  type: NewTransactionType;
  assetId: number;
  /** Units of `assetId`, or a money amount when quantityKind is "cash". */
  quantity: string;
  /** Price of one unit in `priceCurrency`, or null. */
  pricePerUnit: string | null;
  /** For trades: settlement currency. For cash external: the cash currency. */
  priceCurrency: CurrencyCode | null;
  /** Fee as a decimal string (always present; "0" = known zero). */
  fee: string;
  feeCurrency: CurrencyCode | null;
  isExternal: boolean;
  /** NEW external DEPOSIT/WITHDRAW: cash vs in-kind; null otherwise. */
  quantityKind: QuantityKind | null;
  transactionDate: Date;
  fromLocation: string | null;
  toLocation: string | null;
  toAssetId: number | null;
}

function positiveInt(value: unknown, field: string): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`${field} must be a positive integer`);
  return n;
}

function asDecimalString(
  value: unknown,
  field: string,
  maxDecimals: number,
  opts: { positive: boolean },
): string {
  if (value === null || value === undefined || value === "") {
    throw badRequest(`${field} is required`);
  }
  const raw = (typeof value === "number" ? String(value) : String(value).trim()).replace(/^\+/, "");
  if (!/^-?\d+(\.\d+)?$/.test(raw)) throw badRequest(`${field} must be a number`);
  const negative = raw.startsWith("-");
  const magnitude = negative ? raw.slice(1) : raw;
  const [intPart, frac = ""] = magnitude.split(".");
  if (frac.length > maxDecimals) {
    throw badRequest(`${field} supports at most ${maxDecimals} decimal places`);
  }
  if (intPart.replace(/^0+/, "").length > 12) throw badRequest(`${field} is out of range`);
  const isZero = /^0+(\.0+)?$/.test(magnitude);
  if (opts.positive && (negative || isZero)) throw badRequest(`${field} must be greater than zero`);
  if (!opts.positive && negative) throw badRequest(`${field} must be zero or greater`);
  return isZero ? "0" : `${negative ? "-" : ""}${intPart}.${frac}`.replace(/\.$/, "");
}

function asCurrency(value: unknown, field: string, required: boolean): CurrencyCode | null {
  if (value === null || value === undefined || value === "") {
    if (required) throw badRequest(`${field} is required`);
    return null;
  }
  const code = String(value).trim().toUpperCase();
  if (!(SUPPORTED_CURRENCIES as readonly string[]).includes(code)) {
    throw badRequest(`${field} must be one of ${SUPPORTED_CURRENCIES.join(", ")}`);
  }
  return code as CurrencyCode;
}

function asDate(value: unknown): Date {
  if (value === null || value === undefined || value === "") throw badRequest("date is required");
  const text = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw badRequest("date must be YYYY-MM-DD");
  const date = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
    throw badRequest("date is not a valid calendar date");
  }
  return date;
}

function optionalText(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > 50) throw badRequest(`${field} must be 50 characters or fewer`);
  return text;
}

/** Parses and validates raw client input for a new/updated transaction. */
export function parseTransactionInput(raw: unknown): NormalizedTransaction {
  if (!raw || typeof raw !== "object") throw badRequest("Invalid transaction payload");
  const body = raw as Record<string, unknown>;

  const type = String(body.type ?? "").trim().toUpperCase() as NewTransactionType;
  if (!NEW_TRANSACTION_TYPES.includes(type)) {
    throw badRequest(`Unsupported transaction type: ${type || "(missing)"}`);
  }

  const assetId = positiveInt(body.assetId, "assetId");
  const quantity = asDecimalString(body.quantity, "quantity", QUANTITY_DECIMALS, { positive: true });
  const transactionDate = asDate(body.date);

  const fee =
    body.fee === null || body.fee === undefined || body.fee === ""
      ? "0"
      : asDecimalString(body.fee, "fee", FEE_DECIMALS, { positive: false });

  let pricePerUnit: string | null = null;
  let priceCurrency: CurrencyCode | null = null;
  let feeCurrency: CurrencyCode | null = null;
  let quantityKind: QuantityKind | null = null;
  let fromLocation: string | null = null;
  let toLocation: string | null = null;
  let toAssetId: number | null = null;

  if (isTradeType(type)) {
    pricePerUnit = asDecimalString(body.pricePerUnit, "pricePerUnit", PRICE_DECIMALS, { positive: true });
    priceCurrency = asCurrency(body.priceCurrency, "priceCurrency", true);
  }

  if (isExternalType(type)) {
    const kind = String(body.quantityKind ?? "").trim().toLowerCase();
    if (kind !== "cash" && kind !== "in-kind") {
      throw badRequest('quantityKind must be "cash" or "in-kind" for deposits and withdrawals');
    }
    quantityKind = kind;
    if (kind === "cash") {
      // The quantity IS the cash amount; its currency is explicit. No artificial
      // unit price is required, and the asset's native currency is not assumed.
      priceCurrency = asCurrency(body.cashCurrency, "cashCurrency", true);
    }
    // in-kind: units only; monetary flow stays unknown without valuation evidence.
  }

  if (fee !== "0") {
    feeCurrency = asCurrency(body.feeCurrency, "feeCurrency", true);
  }

  if (type === "TRANSFER") {
    toAssetId =
      body.toAssetId === null || body.toAssetId === undefined || body.toAssetId === ""
        ? null
        : positiveInt(body.toAssetId, "toAssetId");
    if (toAssetId !== null && toAssetId !== assetId) {
      throw badRequest(
        "Cross-asset transfers are not supported; record a SELL and a BUY instead",
      );
    }
    fromLocation = optionalText(body.fromLocation, "fromLocation");
    toLocation = optionalText(body.toLocation, "toLocation");
  }

  return {
    type,
    assetId,
    quantity,
    pricePerUnit,
    priceCurrency,
    fee,
    feeCurrency,
    isExternal: isExternalType(type),
    quantityKind,
    transactionDate,
    fromLocation,
    toLocation,
    toAssetId,
  };
}
