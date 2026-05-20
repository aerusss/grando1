import { BarChart, Card } from '@tremor/react';

interface LeadsBySourceChartProps {
  data: Array<{ source: string; leads: number }>;
}

export function LeadsBySourceChart({ data }: LeadsBySourceChartProps) {
  const chartData = data.map((d) => ({ Origem: d.source, Leads: d.leads }));

  return (
    <Card>
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Leads por origem</h3>
      <BarChart className="h-56" data={chartData} index="Origem" categories={['Leads']} colors={['sky']} />
    </Card>
  );
}
