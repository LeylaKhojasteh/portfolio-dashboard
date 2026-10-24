import type { PaletteKey } from "@/lib/chart-theme";
import { ensureOk } from "@/lib/api-client/error";
import { cachedRequest } from "@/lib/api-client/request-cache";

export interface AllocationSliceApiDto {
  id: PaletteKey;
  assetId: number;
  /** Translated asset name only. */
  label: string;
  /** Translated generic storage category. */
  location: string;
  percentage: number;
  value: number;
  color: string;
}

/**
 * Allocation only — no recent activity, market overview or BTC quote. The two
 * dashboard allocation cards share one cached request for the same portfolio.
 */
export function getAllocation(
  portfolioId: number,
  language: "EN" | "FA" = "EN",
): Promise<AllocationSliceApiDto[]> {
  return cachedRequest(`allocation:${portfolioId}:${language}`, async () => {
    const params = new URLSearchParams({ portfolioId: String(portfolioId), lang: language });
    const res = await fetch(`/api/allocation?${params.toString()}`, { cache: "no-store" });
    await ensureOk(res);
    const json = await res.json();
    return json.data as AllocationSliceApiDto[];
  });
}
