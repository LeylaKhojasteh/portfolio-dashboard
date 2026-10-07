import { badRequest } from "./api/errors.ts";

/**
 * Contract for manually recording an asset's MONETARY VALUATION (the same shape
 * as the imported data): one `assets` row plus one dated `asset_holdings` row.
 * The amount is a recorded value in the valuation currency — never a quantity,
 * purchase cost, or cash contribution.
 */

export const VALUATION_CURRENCIES = ["USD", "TOMAN"] as const;
export type ValuationCurrency = (typeof VALUATION_CURRENCIES)[number];

export interface NewAssetInput {
  name: string;
  type: string;
  location: string;
  description: string | null;
  notes: string | null;
  /** Recorded monetary value, decimal string (zero allowed). */
  value: string;
  currency: ValuationCurrency;
  valuationDate: Date;
  /** Optional explicit Binance spot symbol (e.g. "BTCUSDT"); null when unset. */
  quoteSymbol: string | null;
}

export interface NewValuationInput {
  value: string;
  /** Optional; when provided it must match the asset's existing currency. */
  currency: ValuationCurrency | null;
  valuationDate: Date;
  notes: string | null;
}

function text(value: unknown, field: string, max: number, required: boolean): string | null {
  if (value === null || value === undefined) {
    if (required) throw badRequest(`${field} is required`);
    return null;
  }
  const trimmed = String(value).trim();
  if (!trimmed) {
    if (required) throw badRequest(`${field} is required`);
    return null;
  }
  if (trimmed.length > max) throw badRequest(`${field} must be ${max} characters or fewer`);
  return trimmed;
}

function asCurrency(value: unknown, field: string, required: boolean): ValuationCurrency | null {
  if (value === null || value === undefined || value === "") {
    if (required) throw badRequest(`${field} is required`);
    return null;
  }
  const code = String(value).trim().toUpperCase();
  if (!(VALUATION_CURRENCIES as readonly string[]).includes(code)) {
    throw badRequest(`${field} must be one of ${VALUATION_CURRENCIES.join(", ")}`);
  }
  return code as ValuationCurrency;
}

/** A recorded value: decimal string, >= 0 (an explicit zero is valid), <= 8 dp. */
function asValue(value: unknown, field: string): string {
  if (value === null || value === undefined || value === "") throw badRequest(`${field} is required`);
  const raw = (typeof value === "number" ? String(value) : String(value).trim()).replace(/^\+/, "");
  if (!/^\d+(\.\d+)?$/.test(raw)) throw badRequest(`${field} must be a non-negative number`);
  const [intPart, frac = ""] = raw.split(".");
  if (frac.length > 8) throw badRequest(`${field} supports at most 8 decimal places`);
  if (intPart.replace(/^0+/, "").length > 12) throw badRequest(`${field} is out of range`);
  const isZero = /^0+(\.0+)?$/.test(raw);
  return isZero ? "0" : raw;
}

function asDate(value: unknown, field: string): Date {
  if (value === null || value === undefined || value === "") throw badRequest(`${field} is required`);
  const text = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw badRequest(`${field} must be YYYY-MM-DD`);
  const date = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
    throw badRequest(`${field} is not a valid calendar date`);
  }
  return date;
}

export function parseNewAssetInput(raw: unknown): NewAssetInput {
  if (!raw || typeof raw !== "object") throw badRequest("Invalid asset payload");
  const body = raw as Record<string, unknown>;
  const quoteSymbolRaw = text(body.quoteSymbol, "quoteSymbol", 20, false);
  const quoteSymbol = quoteSymbolRaw ? quoteSymbolRaw.toUpperCase() : null;
  if (quoteSymbol && !/^[A-Z0-9]{3,20}$/.test(quoteSymbol)) {
    throw badRequest("quoteSymbol must be alphanumeric");
  }
  return {
    name: text(body.name, "name", 50, true) as string,
    type: text(body.type, "type", 50, true) as string,
    location: text(body.location, "location", 50, true) as string,
    description: text(body.description, "description", 500, false),
    notes: text(body.notes, "notes", 500, false),
    value: asValue(body.value, "recordedValue"),
    currency: asCurrency(body.currency, "currency", true) as ValuationCurrency,
    valuationDate: asDate(body.valuationDate, "valuationDate"),
    quoteSymbol,
  };
}

export function parseNewValuationInput(raw: unknown): NewValuationInput {
  if (!raw || typeof raw !== "object") throw badRequest("Invalid valuation payload");
  const body = raw as Record<string, unknown>;
  return {
    value: asValue(body.value, "recordedValue"),
    currency: asCurrency(body.currency, "currency", false),
    valuationDate: asDate(body.valuationDate, "valuationDate"),
    notes: text(body.notes, "notes", 500, false),
  };
}
