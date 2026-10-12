import type { Currency } from "@/types";
import { USDT_USD_PARITY } from "./usdt.ts";

/**
 * Pure transaction-value contract.
 *
 * The database records one `quantity` and one `price_per_unit` per leg whose
 * meaning changes with `transaction_type`, and it never records the currency of
 * a BUY/SELL notional nor of a fee. `native_currency` is the asset's VALUATION
 * currency, which is not necessarily the payment or fee currency.
 *
 * Because the owner has not confirmed the currency of a conversion notional and
 * a `group_id` alone does not prove a currency or that an event is internal,
 * a BUY/SELL notional is reported with `value: null` and `valueCurrency: null`.
 * Only amounts whose meaning is unambiguous are valued.
 */

export type TransactionKind = "BUY" | "SELL" | "TRANSFER" | "DEPOSIT" | "WITHDRAW";

export interface TransactionLeg {
  transactionType: string;
  quantity: number | null;
  pricePerUnit: number | null;
  /** Stored fee: `0` is a known zero, `null` is unknown. */
  fee: number | null;
  nativeCurrency: Currency | null;
  /** Explicit settlement currency (NEW rows only); undefined/null for legacy. */
  priceCurrency?: Currency | null;
  /** Explicit fee currency (NEW rows only); undefined/null for legacy. */
  feeCurrency?: Currency | null;
  /** Explicit boundary flag (NEW rows only); undefined/null for legacy. */
  isExternal?: boolean | null;
  /** "cash" or "in-kind" for NEW/confirmed rows; null otherwise. */
  quantityKind?: string | null;
  /** Owner-confirmed monetary principal, stored separately from quantity. */
  monetaryAmount?: number | null;
  /** True only for an explicitly identified USDT instrument. */
  isUsdt?: boolean;
}

export interface TransactionValue {
  /** Raw recorded quantity, preserved even when its meaning is unknown. */
  amount: number | null;
  /** Monetary notional, or null when the currency/meaning is not proven. */
  value: number | null;
  /** Currency of `value`; null means unknown and must not be shown as USD. */
  valueCurrency: Currency | null;
  /** Asset units (stored for in-kind rows, derived for cash rows), else null. */
  units: number | null;
  /** Fee passthrough: 0 = known zero, null = unknown. */
  fee: number | null;
  /** Fee currency; null when unknown/not recorded. */
  feeCurrency: Currency | null;
  /** Explicit external/internal flag when known. */
  isExternal: boolean | null;
  kind: TransactionKind | null;
}

export function normalizeTransactionKind(raw: string): TransactionKind | null {
  const value = raw.trim().toUpperCase();
  return ["BUY", "SELL", "TRANSFER", "DEPOSIT", "WITHDRAW"].includes(value)
    ? (value as TransactionKind)
    : null;
}

export function computeTransactionValue(leg: TransactionLeg): TransactionValue {
  const kind = normalizeTransactionKind(leg.transactionType);
  const amount = leg.quantity !== null && Number.isFinite(leg.quantity) ? leg.quantity : null;
  const fee = leg.fee !== null && Number.isFinite(leg.fee) ? leg.fee : null;
  const isExternal = leg.isExternal ?? null;
  // NEW/confirmed rows set is_external explicitly; legacy rows leave it null.
  const explicit = isExternal !== null;
  const quantityKind = leg.quantityKind ?? null;
  const price = leg.pricePerUnit !== null && Number.isFinite(leg.pricePerUnit) ? leg.pricePerUnit : null;

  const base: TransactionValue = {
    amount,
    value: null,
    valueCurrency: null,
    units: null,
    fee,
    feeCurrency: (leg.feeCurrency as Currency | null) ?? null,
    isExternal,
    kind,
  };

  if (explicit) {
    if (kind !== "DEPOSIT" && kind !== "WITHDRAW" && kind !== "BUY" && kind !== "SELL") {
      return base; // TRANSFER carries no monetary value
    }
    const principal =
      leg.monetaryAmount !== null && leg.monetaryAmount !== undefined && Number.isFinite(leg.monetaryAmount)
        ? leg.monetaryAmount
        : null;
    const currency = leg.priceCurrency ?? null;

    if (quantityKind === "cash") {
      // quantity (or the stored principal) is a monetary amount.
      const money = principal ?? amount;
      if (money === null) return base;
      return {
        ...base,
        value: money,
        valueCurrency: currency,
        units: price !== null && price > 0 ? money / price : null,
      };
    }
    if (quantityKind === "in-kind") {
      if (amount === null) return base;
      // Stored principal wins (preserves the entered amount over rounded units).
      if (principal !== null) return { ...base, value: principal, valueCurrency: currency, units: amount };
      if (price !== null && currency) return { ...base, value: amount * price, valueCurrency: currency, units: amount };
      // USDT parity policy applies ONLY to explicit USDT instruments.
      if (leg.isUsdt) {
        return { ...base, value: amount * USDT_USD_PARITY, valueCurrency: currency ?? "USD", units: amount };
      }
      return { ...base, units: amount }; // units known, monetary value unknown
    }
    return base; // interpretation unknown — never fabricated
  }

  // Legacy rows that have not been confirmed: previous reading only.
  if (kind === "DEPOSIT" || kind === "WITHDRAW") {
    return { ...base, value: amount, valueCurrency: leg.nativeCurrency };
  }
  return base;
}
