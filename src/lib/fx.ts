/**
 * Dated FX rates. A rate applies to its own date and is the "last known" rate
 * for any later date — never a rate from the future. Pure: no DB, no clock.
 *
 * The distinction this module enforces: converting a RECORDED amount with the
 * applicable rate is a currency conversion of that amount, not a live price.
 */

export interface FxPoint {
  date: string;
  usdToToman: number;
}

export interface DatedRate {
  rate: number;
  /** The date the rate was observed (may be earlier than the date it is used for). */
  rateDate: string;
  /** True when the rate is older than the date it is applied to. */
  stale: boolean;
}

/** Keeps positive, finite rates in chronological order. */
export function buildFxSeries(points: FxPoint[]): FxPoint[] {
  return points
    .filter((point) => point && typeof point.date === "string" && Number.isFinite(point.usdToToman) && point.usdToToman > 0)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * The latest rate observed on or before `date`. Returns null before the first
 * observed rate — a historical conversion with no rate witness is not computable,
 * so it is left unknown rather than defaulted.
 */
export function rateForDate(points: FxPoint[], date: string): DatedRate | null {
  let found: FxPoint | null = null;
  for (const point of points) {
    if (point.date <= date) found = point;
    else break;
  }
  return found ? { rate: found.usdToToman, rateDate: found.date, stale: found.date !== date } : null;
}

/** The most recent rate, used for current-value display only. */
export function latestRate(points: FxPoint[]): DatedRate | null {
  const last = points[points.length - 1];
  return last ? { rate: last.usdToToman, rateDate: last.date, stale: false } : null;
}

/**
 * Age of a rate in whole days relative to `today`. This is separate from
 * whether the rate matches a valuation date: a rate can match the valuation day
 * yet still be old for today's display, and vice versa.
 */
export function rateAgeDays(rateDate: string, today: string): number | null {
  const a = Date.parse(`${rateDate}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Converts a recorded USD amount to the display currency using an explicit rate.
 * Returns null (never 0 or 1) when Toman is requested without a rate.
 */
export function convertUsd(usd: number, currency: "USD" | "TOMAN", rate: number | null): number | null {
  if (currency === "USD") return Number.isFinite(usd) ? usd : null;
  if (rate === null || !Number.isFinite(rate) || rate <= 0) return null;
  return Number.isFinite(usd) ? usd * rate : null;
}
