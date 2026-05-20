import { AreaChart, Card } from '@tremor/react';
import { formatCurrency } from '@autocrm/shared';

interface RevenueChartProps {
  data: Array<{ month: string; revenue: number; expense?: number }>;
}

export function RevenueChart({ data }: RevenueChartProps) {
  const chartData = data.map((d) => ({
    Mês: d.month,
    Receita: d.revenue,
    Despesas: d.expense ?? d.revenue * 0.15,
  }));

  return (
    <Card>
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Receita mensal</h3>
      <AreaChart
        className="h-56"
        data={chartData}
        index="Mês"
        categories={['Receita', 'Despesas']}
        colors={['sky', 'rose']}
        valueFormatter={(v) => formatCurrency(v)}
        showAnimation
      />
    </Card>
  );
}
