import type { DateRange } from "@/types";

/**
 * Date-based range filtering and date alignment. Pure: no DB, no clock.
 *
 * The window is measured in REAL dates, not in record count, and its end basis
 * is the caller's series end (the portfolio series), so every consumer agrees.
 * Aligning a benchmark/price series by date (latest observation on or before the
 * point) never fills a past date with a future value.
 */

export interface Dated {
  date: string;
}

export interface DatedValue extends Dated {
  value: number;
}

export interface AsOfValue {
  value: number;
  date: string;
  /** True when the source observation is older than the requested date. */
  stale: boolean;
}

const DAY_MS = 86_400_000;

/** Window length in days per range option; `1M` is a literal 30-day window. */
const RANGE_DAYS: Record<DateRange, number> = {
  D: 7,
  W: 28,
  "1M": 30,
  "3M": 91,
  "6M": 182,
  "1Y": 365,
};

export function rangeDays(range: DateRange): number {
  return RANGE_DAYS[range];
}

/**
 * Keeps items whose date falls inside the last `range` days ending at `endDate`
 * (default: the series' own last date). Length is never treated as days.
 */
export function filterByRange<T extends Dated>(
  series: T[],
  range: DateRange,
  endDate?: string,
): T[] {
  if (series.length === 0) return [];
  const end = endDate ?? series[series.length - 1].date;
  const endMs = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(endMs)) return series.slice();
  const cutoff = endMs - rangeDays(range) * DAY_MS;
  return series.filter((item) => {
    const itemMs = Date.parse(`${item.date}T00:00:00Z`);
    return !Number.isNaN(itemMs) && itemMs > cutoff && itemMs <= endMs;
  });
}

/**
 * The latest source observation on or before `date`, or null before the first
 * observation — a past date is never filled with a future value.
 */
export function valueAsOf<T extends DatedValue>(series: T[], date: string): AsOfValue | null {
  let found: T | null = null;
  for (const item of series) {
    if (item.date <= date) found = item;
    else break;
  }
  return found ? { value: found.value, date: found.date, stale: found.date !== date } : null;
}

/**
 * Aligns a dated source (e.g. BTC or FX) to target point dates. The series must
 * be sorted ascending; missing points become null rather than a fabricated 0.
 */
export function alignValues<T extends DatedValue>(series: T[], dates: string[]): (number | null)[] {
  return dates.map((date) => {
    const asOf = valueAsOf(series, date);
    return asOf ? asOf.value : null;
  });
}
