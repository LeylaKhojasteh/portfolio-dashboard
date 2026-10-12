/**
 * Central accounting policy for Tether (USDT).
 *
 * Owner-approved application policy: 1 USDT = 1 USD. This is an explicit
 * application convention, NOT a market fact, and it applies ONLY to assets
 * identified as USDT — never to other assets merely because their
 * native_currency is USD.
 */
export const USDT_USD_PARITY = 1;

const USDT_NAMES = new Set(["usdt", "تتر", "tether", "usdt (tether)", "tether usdt"]);

/** True only for an explicitly recognised USDT instrument name. */
export function isUsdtAssetName(name: string | null | undefined): boolean {
  if (!name) return false;
  return USDT_NAMES.has(name.trim().toLowerCase());
}
