import { DashboardShell } from "@/components/layout/dashboard-shell";
import { transactionRepository } from "@/lib/repositories/transaction.repository";
import { formatMoney } from "@/lib/format";

export default async function TransactionsPage() {
  const transactions = await transactionRepository.getRecentTransactions(50);

  return (
    <DashboardShell>
      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-2">
          <h2 className="text-[13px] font-semibold tracking-tight text-ink">Transactions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-line bg-surface-sunken/60">
                <th scope="col" className="th-eyebrow px-4 py-1 text-start">Asset</th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-start">Date</th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-start">Type</th>
                <th scope="col" className="th-eyebrow px-2 py-1 text-end">Value</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id} className="border-b border-line-soft last:border-b-0">
                   <td className="px-4 py-2 text-[11px] font-medium text-ink">{tx.asset}</td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">
                    {tx.transactionDate ? new Date(tx.transactionDate).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-2 py-2 text-[11px] text-ink-muted">{tx.transactionType}</td>
                  <td className="numeric px-2 py-2 text-end text-[11px] font-semibold text-ink">
                    {formatMoney(tx.pricePerUnit ? Number(tx.pricePerUnit) : 0, "USD", { compact: true })}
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
