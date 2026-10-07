/**
 * Calendar date helpers. The database `date` columns carry no time; pg returns
 * them as a JS Date at LOCAL midnight, so `toISOString()` shifts them back a day
 * in positive-offset timezones. Reading the local calendar fields preserves the
 * date that was actually stored.
 */
export function toDateOnly(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** True for a well-formed `yyyy-mm-dd` string. */
export function isDateOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
