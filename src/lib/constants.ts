import type { Currency, DateRange } from "@/types";
import type { TranslationKey } from "@/locales";

export const SNAPSHOT_DATE = new Date().toISOString().slice(0, 10);
export const SNAPSHOT_TIME = new Date().toTimeString().slice(0, 5);

export interface DateRangeOption {
  value: DateRange;
  labelKey: TranslationKey;
  days: number;
}

export const DATE_RANGE_OPTIONS: DateRangeOption[] = [
  { value: "D", labelKey: "range.D", days: 7 },
  { value: "W", labelKey: "range.W", days: 28 },
  { value: "1M", labelKey: "range.1M", days: 30 },
  { value: "3M", labelKey: "range.3M", days: 91 },
  { value: "6M", labelKey: "range.6M", days: 182 },
  { value: "1Y", labelKey: "range.1Y", days: 365 },
];

export const CURRENCY_OPTIONS: { value: Currency; label: string }[] = [
  { value: "USD", label: "USD" },
  { value: "TOMAN", label: "TOMAN" },
];
