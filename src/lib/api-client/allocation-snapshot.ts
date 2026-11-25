import { ensureOk } from "@/lib/api-client/error";
import { cachedRequest } from "@/lib/api-client/request-cache";
import type { AllocationSliceApiDto } from "@/lib/api-client/allocation";

export interface AllocationSnapshotDto {
  slices: AllocationSliceApiDto[];
  valuationDate: string | null;
  usdToTomanRate: number | null;
}

/** Allocation for the last recorded valuation, not the live FX rate. */
export function getAllocationSnapshot(
  portfolioId: number,
  language: "EN" | "FA" = "EN",
): Promise<AllocationSnapshotDto> {
  return cachedRequest(`allocation-snapshot:${portfolioId}:${language}`, async () => {
    const params = new URLSearchParams({ portfolioId: String(portfolioId), lang: language });
    const res = await fetch(`/api/allocation/snapshot?${params.toString()}`, { cache: "no-store" });
    await ensureOk(res);
    const json = await res.json();
    return json.data as AllocationSnapshotDto;
  });
}
