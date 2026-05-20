import { useState } from 'react';
import { formatCurrency } from '@autocrm/shared';
import { PageHeader } from '@/components/ui/PageHeader';
import { KPICard } from '@/components/ui/KPICard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useCashflow, useDre, useFinanceTransactions } from '@/hooks/use-finance';
import { apiDownload } from '@/lib/api';
import { useDashboardOverview } from '@/hooks/use-dashboard';
import { Wallet, TrendingUp, TrendingDown } from 'lucide-react';

export function FinancePage() {
  const [tab, setTab] = useState<'transactions' | 'cashflow' | 'dre'>('transactions');
  const [exporting, setExporting] = useState(false);
  const { data: overview } = useDashboardOverview();
  const fin = overview?.data?.finance;

  const { data: txs, isLoading: loadingTxs } = useFinanceTransactions();

  const from = new Date();
  from.setMonth(from.getMonth() - 1);
  const to = new Date();
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);

  const { data: cashflow, isLoading: loadingCf } = useCashflow(fromStr, toStr);
  const { data: dre, isLoading: loadingDre } = useDre(new Date().getFullYear());

  const handleExport = async () => {
    setExporting(true);
    try {
      await apiDownload('/finance/export', 'transactions.csv');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        subtitle="Transações, fluxo de caixa e DRE"
        actions={
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="text-sm text-sky-600 hover:underline disabled:opacity-50"
          >
            {exporting ? 'Exportando...' : 'Exportar CSV'}
          </button>
        }
      />

      {fin && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KPICard title="Receita do mês" value={formatCurrency(fin.monthRevenue)} icon={TrendingUp} color="#10b981" />
          <KPICard title="Despesas do mês" value={formatCurrency(fin.monthExpense)} icon={TrendingDown} color="#ef4444" />
          <KPICard
            title="Lucro bruto"
            value={formatCurrency(fin.monthRevenue - fin.monthExpense)}
            icon={Wallet}
            color="#0ea5e9"
          />
          <KPICard title="A receber" value={formatCurrency(fin.pendingReceivable)} icon={Wallet} color="#f59e0b" />
        </div>
      )}

      <div className="flex gap-2 text-sm">
        {(['transactions', 'cashflow', 'dre'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-md border ${
              tab === t ? 'bg-sky-600 text-white border-sky-600' : 'bg-white border-slate-200'
            }`}
          >
            {t === 'transactions' ? 'Lançamentos' : t === 'cashflow' ? 'Fluxo' : 'DRE'}
          </button>
        ))}
      </div>

      {tab === 'transactions' && (
        <>
          {loadingTxs && <LoadingSkeleton rows={5} />}
          <Card>
            <CardHeader>
              <CardTitle>Lançamentos recentes</CardTitle>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="pb-2">Descrição</th>
                    <th>Tipo</th>
                    <th>Valor</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {txs?.data?.map((t) => (
                    <tr key={t.id} className="border-b border-slate-50">
                      <td className="py-2">{t.description}</td>
                      <td>{t.type}</td>
                      <td className={t.type === 'INCOME' ? 'text-emerald-600' : 'text-red-600'}>
                        {formatCurrency(t.amount)}
                      </td>
                      <td>{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {tab === 'cashflow' && (
        <Card>
          <CardHeader>
            <CardTitle>Fluxo de caixa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {loadingCf && <LoadingSkeleton rows={4} />}
            {cashflow?.data?.map((row) => (
              <div key={row.date} className="flex justify-between border-b py-1">
                <span>{row.date}</span>
                <span className="text-emerald-600">+{formatCurrency(row.income)}</span>
                <span className="text-red-600">-{formatCurrency(row.expense)}</span>
                <span className="font-medium">{formatCurrency(row.accumulated)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === 'dre' && (
        <Card>
          <CardHeader>
            <CardTitle>DRE {new Date().getFullYear()}</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingDre && <LoadingSkeleton rows={4} />}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {dre?.data?.map((m) => (
                <div key={m.month} className="rounded-lg border p-3 text-sm">
                  <p className="text-slate-500">Mês {m.month}</p>
                  <p className="font-semibold">{formatCurrency(m.netProfit)}</p>
                  <p className="text-xs text-slate-400">Margem {m.margin}%</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
