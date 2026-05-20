import { DonutChart, Card } from '@tremor/react';

interface VehicleStatusChartProps {
  data: Record<string, number>;
}

const LABELS: Record<string, string> = {
  AVAILABLE: 'Disponível',
  RESERVED: 'Reservado',
  SOLD: 'Vendido',
  PREPARATION: 'Preparação',
  CONSIGNMENT: 'Consignado',
};

export function VehicleStatusChart({ data }: VehicleStatusChartProps) {
  const chartData = Object.entries(data).map(([k, v]) => ({
    status: LABELS[k] ?? k,
    count: v,
  }));

  return (
    <Card>
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Status do estoque</h3>
      <DonutChart
        className="h-56"
        data={chartData}
        index="status"
        category="count"
        colors={['emerald', 'amber', 'slate', 'sky', 'violet']}
      />
    </Card>
  );
}
