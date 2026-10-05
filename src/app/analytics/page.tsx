import { DashboardShell } from "@/components/layout/dashboard-shell";
import { portfolioService } from "@/lib/services/portfolio.service";

export default async function AnalyticsPage() {
  const [allocation, recentActivity, marketOverview] = await Promise.all([
    portfolioService.getAssetAllocation(),
    portfolioService.getRecentActivity(50),
    portfolioService.getMarketOverview(),
  ]);

  const totalValue = allocation.reduce((sum, a) => sum + a.valueUsd, 0);
  const slices = allocation.map((item) => ({
    id: item.name,
    label: item.name,
    percentage: totalValue > 0 ? (item.valueUsd / totalValue) * 100 : 0,
    value: item.valueUsd,
  }));

  return (
    <DashboardShell>
      <div className="grid grid-cols-1 gap-3">
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-[13px] font-semibold tracking-tight text-ink">Allocation</h2>
          <div className="space-y-2">
            {slices.map((item) => (
              <div key={item.id} className="flex items-center justify-between">
                <span className="text-[11px] text-ink-muted">{item.label}</span>
                <span className="text-[11px] font-medium text-ink">
                  {item.percentage.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-[13px] font-semibold tracking-tight text-ink">Recent Activity</h2>
          <div className="space-y-2">
            {recentActivity.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between">
                <span className="text-[11px] text-ink-muted">
                  {tx.transactionType} · Asset #{tx.assetId}
                </span>
                <span className="text-[11px] font-medium text-ink">
                  {tx.transactionDate ? new Date(tx.transactionDate).toLocaleDateString() : "—"}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-[13px] font-semibold tracking-tight text-ink">Market Overview</h2>
          {marketOverview ? (
            <div className="grid grid-cols-3 gap-4">
              <div>
                <span className="text-[10px] text-ink-faint">USD/TOMAN</span>
                <p className="numeric text-[12px] font-semibold text-ink">
                  {Number(marketOverview.usdToToman).toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-ink-faint">BTC/USD</span>
                <p className="numeric text-[12px] font-semibold text-ink">
                  {Number(marketOverview.btcToUsd).toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-ink-faint">GOLD/TOMAN</span>
                <p className="numeric text-[12px] font-semibold text-ink">
                  {Number(marketOverview.gold18ToToman).toLocaleString()}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-ink-muted">No market data available</p>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
