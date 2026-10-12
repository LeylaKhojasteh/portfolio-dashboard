import { badRequest } from "./api/errors.ts";

/**
 * Owner-confirmed transaction contract.
 *
 * - BUY/SELL: internal trades. The owner enters a monetary amount and an
 *   execution unit price; units = amount / unitPrice.
 * - DEPOSIT/WITHDRAW: capital entering/leaving the portfolio (external).
 *   Monetary amount is in the asset's native currency; an optional unit price
 *   derives asset units (in-kind), otherwise it is a cash amount.
 * - TRANSFER: internal movement of asset units between locations.
 *
 * Currency and all derived metadata (price_currency, fee_currency, is_external,
 * quantity_kind) are resolved on the SERVER, never from the client.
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

const MONEY_DECIMALS = 8;
const PRICE_DECIMALS = 4;
const FEE_DECIMALS = 2;
const UNIT_DECIMALS = 8;

export function isTradeType(type: NewTransactionType): boolean {
  return type === "BUY" || type === "SELL";
}

export function isExternalType(type: NewTransactionType): boolean {
  return type === "DEPOSIT" || type === "WITHDRAW";
}

export interface ParsedTransaction {
  type: NewTransactionType;
  assetId: number;
  transactionDate: Date;
  /** Money in the selected currency, decimal string. */
  monetaryAmount: string | null;
  /** Execution unit price in the selected currency, decimal string. */
  unitPrice: string | null;
  /** Execution/monetary currency of this transaction (null for TRANSFER). */
  currency: CurrencyCode | null;
  /** Asset units (entered for TRANSFER, derived from amount/price otherwise). */
  units: string | null;
  /** Fee as a decimal string; null = unknown (blank), "0" = explicit zero. */
  fee: string | null;
  notes: string | null;
  fromLocation: string | null;
  toLocation: string | null;
  toAssetId: number | null;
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
  if (value === null || value === undefined || value === "") throw badRequest(`${field} is required`);
  const raw = (typeof value === "number" ? String(value) : String(value).trim()).replace(/^\+/, "");
  if (!/^-?\d+(\.\d+)?$/.test(raw)) throw badRequest(`${field} must be a number`);
  const negative = raw.startsWith("-");
  const magnitude = negative ? raw.slice(1) : raw;
  const [intPart, frac = ""] = magnitude.split(".");
  if (frac.length > maxDecimals) throw badRequest(`${field} supports at most ${maxDecimals} decimal places`);
  if (intPart.replace(/^0+/, "").length > 12) throw badRequest(`${field} is out of range`);
  const isZero = /^0+(\.0+)?$/.test(magnitude);
  if (opts.positive && (negative || isZero)) throw badRequest(`${field} must be greater than zero`);
  if (!opts.positive && negative) throw badRequest(`${field} must be zero or greater`);
  return isZero ? "0" : `${negative ? "-" : ""}${intPart}${frac ? `.${frac}` : ""}`;
}

function optionalDecimalString(value: unknown, field: string, maxDecimals: number): string | null {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  return asDecimalString(value, field, maxDecimals, { positive: false });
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
  if (text.length > 500) throw badRequest(`${field} must be 500 characters or fewer`);
  return text;
}

function decimalToBigInt(raw: string): { value: bigint; scale: number } {
  const negative = raw.startsWith("-");
  const magnitude = negative ? raw.slice(1) : raw;
  const [intPart, frac = ""] = magnitude.split(".");
  const digits = `${intPart}${frac}`.replace(/^0+(?=\d)/, "") || "0";
  const value = BigInt(digits);
  return { value: negative ? -value : value, scale: frac.length };
}

/**
 * units = amount / unitPrice, rounded half-up to `scale` decimals (default 8,
 * the database quantity precision). Uses BigInt arithmetic (no float error).
 * A positive amount that would round to 0 units is rejected instead of silently
 * becoming zero.
 */
export function divideDecimals(amount: string, price: string, scale = UNIT_DECIMALS): string {
  const a = decimalToBigInt(amount);
  const p = decimalToBigInt(price);
  if (p.value === BigInt(0)) throw badRequest("unitPrice must be greater than zero");

  const pow10 = (exp: number) => BigInt(10) ** BigInt(exp);
  // units = (a.value / 10^a.scale) / (p.value / 10^p.scale)
  // scaled = units * 10^scale = a.value * 10^(p.scale+scale) / (p.value * 10^a.scale)
  const numerator = a.value * pow10(p.scale + scale);
  const denominator = p.value * pow10(a.scale);
  const negative = (numerator < BigInt(0)) !== (denominator < BigInt(0));
  const n = numerator < BigInt(0) ? -numerator : numerator;
  const d = denominator < BigInt(0) ? -denominator : denominator;
  const rounded = (n * BigInt(2) + d) / (d * BigInt(2)); // half-up

  if (rounded === BigInt(0) && a.value !== BigInt(0)) {
    throw badRequest(
      "The monetary amount is too small for this unit price at 8 decimal places; increase the amount or lower the price",
    );
  }

  const digits = rounded.toString().padStart(scale + 1, "0");
  const intRaw = digits.slice(0, digits.length - scale) || "0";
  const intPart = intRaw.replace(/^0+(?=\d)/, "") || "0";
  const frac = (scale > 0 ? digits.slice(digits.length - scale) : "").replace(/0+$/, "");
  const magnitude = frac ? `${intPart}.${frac}` : intPart;
  return negative ? `-${magnitude}` : magnitude;
}

/** Parses and validates raw client input for a new/updated transaction. */
export function parseNewTransactionInput(raw: unknown): ParsedTransaction {
  if (!raw || typeof raw !== "object") throw badRequest("Invalid transaction payload");
  const body = raw as Record<string, unknown>;

  const type = String(body.type ?? "").trim().toUpperCase() as NewTransactionType;
  if (!NEW_TRANSACTION_TYPES.includes(type)) {
    throw badRequest(`Unsupported transaction type: ${type || "(missing)"}`);
  }
  const assetId = positiveInt(body.assetId, "assetId");
  const transactionDate = asDate(body.date);
  const fee = optionalDecimalString(body.fee, "fee", FEE_DECIMALS);
  const notes = optionalText(body.notes, "notes");

  // TRANSFER: units + locations only; never an external monetary flow.
  if (type === "TRANSFER") {
    const units = asDecimalString(body.units, "units", UNIT_DECIMALS, { positive: true });
    const toAssetId =
      body.toAssetId === null || body.toAssetId === undefined || body.toAssetId === ""
        ? null
        : positiveInt(body.toAssetId, "toAssetId");
    if (toAssetId !== null && toAssetId !== assetId) {
      throw badRequest("Cross-asset transfers are not supported; record a SELL and a BUY instead");
    }
    return {
      type,
      assetId,
      transactionDate,
      monetaryAmount: null,
      unitPrice: null,
      currency: null,
      units,
      fee,
      notes,
      fromLocation: optionalText(body.fromLocation, "fromLocation"),
      toLocation: optionalText(body.toLocation, "toLocation"),
      toAssetId,
    };
  }

  // BUY/SELL and DEPOSIT/WITHDRAW: amount-based.
  const currency = asCurrency(body.currency, "currency", true);
  const monetaryAmount = asDecimalString(body.monetaryAmount, "monetaryAmount", MONEY_DECIMALS, {
    positive: true,
  });
  const unitPriceProvided = body.unitPrice !== null && body.unitPrice !== undefined && String(body.unitPrice).trim() !== "";
  const unitPrice = unitPriceProvided ? asDecimalString(body.unitPrice, "unitPrice", PRICE_DECIMALS, { positive: true }) : null;

  if (isTradeType(type)) {
    if (unitPrice === null) throw badRequest("unitPrice is required for BUY and SELL");
    return {
      type,
      assetId,
      transactionDate,
      monetaryAmount,
      unitPrice,
      currency,
      units: divideDecimals(monetaryAmount, unitPrice),
      fee,
      notes,
      fromLocation: null,
      toLocation: null,
      toAssetId: null,
    };
  }

  // DEPOSIT/WITHDRAW: optional unit price → in-kind units; otherwise cash amount.
  return {
    type,
    assetId,
    transactionDate,
    monetaryAmount,
    unitPrice,
    currency,
    units: unitPrice !== null ? divideDecimals(monetaryAmount, unitPrice) : null,
    fee,
    notes,
    fromLocation: null,
    toLocation: null,
    toAssetId: null,
  };
}
