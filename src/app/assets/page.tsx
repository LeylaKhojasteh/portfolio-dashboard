import { DashboardShell } from "@/components/layout/dashboard-shell";
import { assetRepository } from "@/lib/repositories/asset.repository";
import { formatMoney } from "@/lib/format";

export default async function AssetsPage() {
  const assets = await assetRepository.getAssetsWithLatestHolding();

  return (
    <DashboardShell>
      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-2">
          <h2 className="text-[13px] font-semibold tracking-tight text-ink">Assets</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow px-4 py-1 text-start">Asset</th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-end">Value</th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-end">Allocation</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.id} className="border-b border-line-soft last:border-b-0">
                  <td className="px-4 py-2 text-[11px] font-medium text-ink">{asset.name}</td>
                  <td className="numeric px-2 py-2 text-end text-[11px] font-semibold text-ink">
                    {formatMoney(asset.latestHolding?.amount ?? 0, "USD", { compact: true })}
                  </td>
                  <td className="numeric px-2 py-2 text-end text-[11px] text-ink-muted">
                    —
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
