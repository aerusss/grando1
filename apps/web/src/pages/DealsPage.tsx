import { useQuery } from '@tanstack/react-query';
import { MOCK_DEALS } from '@autocrm/shared';
import { formatCurrency, getDealStageLabel } from '@autocrm/shared';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Card, CardContent } from '@/components/ui/card';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay } from '@/lib/mock-api';
import { apiGet } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type { Deal } from '@autocrm/shared';

export function DealsPage() {
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.deals.all(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_DEALS });
      return apiGet<Deal[]>('/deals');
    },
  });

  const deals = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Negócios" subtitle="Oportunidades em andamento" />

      {isLoading && <LoadingSkeleton rows={3} />}

      <div className="grid gap-4 md:grid-cols-2">
        {deals.map((deal) => (
          <Card key={deal.id}>
            <CardContent className="py-4 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold">{deal.customer.name}</p>
                  <p className="text-sm text-slate-500">
                    {deal.vehicle.brand} {deal.vehicle.model} {deal.vehicle.year}
                  </p>
                </div>
                <StatusBadge status={deal.stage} type="deal" />
              </div>
              <p className="text-lg font-bold text-sky-700">{formatCurrency(deal.salePrice)}</p>
              <p className="text-xs text-slate-500">
                {getDealStageLabel(deal.stage)} · {deal.assignee.name}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {!isLoading && deals.length === 0 && (
        <p className="text-center text-slate-500 py-8">Nenhum negócio ativo.</p>
      )}
    </div>
  );
}
