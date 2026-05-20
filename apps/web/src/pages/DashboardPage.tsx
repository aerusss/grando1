import { Link } from 'react-router-dom';
import { Car, Target, TrendingUp, Wallet, AlertTriangle, BookOpen } from 'lucide-react';
import { formatCurrency, getLeadSourceLabel, MOCK_CONVERSION } from '@autocrm/shared';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { KPICard } from '@/components/ui/KPICard';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RevenueChart } from '@/components/charts/RevenueChart';
import { LeadsBySourceChart } from '@/components/charts/LeadsBySourceChart';
import { VehicleStatusChart } from '@/components/charts/VehicleStatusChart';
import { useDashboardOverview, useDashboardSales, useAiInsights } from '@/hooks/use-dashboard';

export function DashboardPage() {
  const { data: overviewRes, isLoading } = useDashboardOverview();
  const { data: salesRes } = useDashboardSales();
  const { data: insightsRes } = useAiInsights();

  const o = overviewRes?.data;
  const insights = insightsRes?.data?.insights ?? [];

  if (isLoading || !o) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" subtitle="Visão geral da operação" />
        <LoadingSkeleton rows={8} />
      </div>
    );
  }

  const salesData = salesRes?.data as { monthly?: Array<{ month: string; revenue: number }> } | undefined;
  const salesMonthly =
    salesData?.monthly?.map((m) => ({
      month: m.month,
      revenue: m.revenue,
      expense: m.revenue * 0.15,
    })) ?? [];

  const leadsBySource = IS_MOCK_MODE
    ? MOCK_CONVERSION.bySource.map((s) => ({
        source: getLeadSourceLabel(s.source),
        leads: s.leads,
      }))
    : Object.entries(o.leads.byStatus)
        .filter(([, c]) => c > 0)
        .slice(0, 5)
        .map(([status, count]) => ({ source: status, leads: count }));

  const docsLink = (
    <Link
      to="/docs"
      title="Central de ajuda — documentação do sistema"
      aria-label="Abrir documentação"
      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
    >
      <BookOpen className="h-4 w-4" strokeWidth={1.75} />
    </Link>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        subtitle="Visão geral da operação"
        actions={docsLink}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          title="Veículos em estoque"
          value={String(o.stock.total)}
          subtitle={`${o.stock.available} disponíveis`}
          icon={Car}
          color="#0ea5e9"
        />
        <KPICard
          title="Leads hoje"
          value={String(o.leads.today)}
          subtitle={`${o.leads.week} esta semana`}
          icon={Target}
          color="#8b5cf6"
        />
        <KPICard
          title="Vendas do mês"
          value={String(o.deals.month)}
          subtitle={formatCurrency(o.deals.revenue)}
          icon={TrendingUp}
          color="#10b981"
        />
        <KPICard
          title="Saldo atual"
          value={formatCurrency(o.finance.cashBalance)}
          subtitle={`A receber: ${formatCurrency(o.finance.pendingReceivable)}`}
          icon={Wallet}
          color="#f59e0b"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart data={salesMonthly} />
        </div>
        <VehicleStatusChart
          data={{
            AVAILABLE: o.stock.available,
            RESERVED: o.stock.reserved,
            SOLD: o.stock.sold,
            PREPARATION: o.stock.preparation,
          }}
        />
      </div>

      <LeadsBySourceChart data={leadsBySource} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Alertas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Link to="/vehicles" className="block text-red-600 hover:underline">
              {o.alerts.stoppedVehicles} veículos parados &gt; 30 dias
            </Link>
            <Link to="/finance" className="block text-amber-600 hover:underline">
              {o.alerts.overduePayments} contas vencidas
            </Link>
            <Link to="/leads" className="block text-sky-600 hover:underline">
              {o.alerts.followUpsDue} follow-ups para hoje
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Insights da IA</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.map((ins, i) => (
              <div
                key={i}
                className="rounded-lg border p-3 text-sm"
              >
                <span
                  className={`text-xs font-medium uppercase ${
                    ins.type === 'WARNING'
                      ? 'text-amber-600'
                      : ins.type === 'OPPORTUNITY'
                        ? 'text-sky-600'
                        : 'text-emerald-600'
                  }`}
                >
                  {ins.type}
                </span>
                <p className="font-medium mt-1">{ins.title}</p>
                <p className="text-slate-500 mt-1">{ins.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
