import type { Currency } from "@/types";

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
  /** "cash" or "in-kind" for NEW external rows; null otherwise. */
  quantityKind?: string | null;
}

export interface TransactionValue {
  /** Raw recorded quantity, preserved even when its meaning is unknown. */
  amount: number | null;
  /** Monetary notional, or null when the currency/meaning is not proven. */
  value: number | null;
  /** Currency of `value`; null means unknown and must not be shown as USD. */
  valueCurrency: Currency | null;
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
  // NEW rows set is_external explicitly; legacy rows leave it null.
  const explicit = isExternal !== null;

  const base: TransactionValue = {
    amount,
    value: null,
    valueCurrency: null,
    fee,
    feeCurrency: (leg.feeCurrency as Currency | null) ?? null,
    isExternal,
    kind,
  };

  if (explicit) {
    // Cash DEPOSIT/WITHDRAW: quantity is the money amount in price_currency.
    if (
      (kind === "DEPOSIT" || kind === "WITHDRAW") &&
      leg.quantityKind === "cash" &&
      amount !== null &&
      leg.priceCurrency
    ) {
      return { ...base, value: amount, valueCurrency: leg.priceCurrency };
    }
    // Priced trade: notional = quantity × unit price in the explicit currency.
    if ((kind === "BUY" || kind === "SELL") && amount !== null && leg.pricePerUnit !== null) {
      return { ...base, value: amount * leg.pricePerUnit, valueCurrency: leg.priceCurrency ?? null };
    }
    // In-kind external and TRANSFER carry no monetary value here.
    return base;
  }

  // Legacy rows. DEPOSIT/WITHDRAW recorded a cash amount in the asset's native
  // currency; BUY/SELL and TRANSFER notional currency is unknown.
  if (kind === "DEPOSIT" || kind === "WITHDRAW") {
    return { ...base, value: amount, valueCurrency: leg.nativeCurrency };
  }

  return base;
}
