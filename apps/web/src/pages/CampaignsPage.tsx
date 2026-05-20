import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useCampaigns } from '@/hooks/use-campaigns';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { queryKeys } from '@/lib/query-client';

export function CampaignsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useCampaigns();
  const campaigns = data?.data ?? [];

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{
        data: { crm: { updated: number }; meta: { message: string }; google: { message: string } };
      }>('/campaigns/sync');
      return res.data.data;
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all() });
      toast.success(
        `Sync OK — ${result.crm.updated} campanha(s). Meta: ${result.meta.message}`,
      );
    },
    onError: () => toast.error('Falha na sincronização'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campanhas"
        subtitle="ROI e performance por canal"
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
            Sincronizar
          </Button>
        }
      />

      {isLoading && <LoadingSkeleton rows={3} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {campaigns.map((c) => (
          <Card key={c.id}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{c.platform}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <p className="font-medium truncate">{c.name}</p>
              <p>Gasto: {formatCurrency(c.spent)}</p>
              <p>Leads: {c.leads}</p>
              <p className={c.roi && c.roi > 0 ? 'text-emerald-600' : 'text-red-600'}>
                ROI: {c.roi != null ? `${c.roi.toFixed(1)}%` : '—'}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalhamento</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {campaigns.map((c) => (
              <li key={c.id} className="py-3 flex justify-between text-sm">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-slate-500">{c.platform}</p>
                </div>
                <div className="text-right">
                  <p>CPL: {c.cpl != null ? formatCurrency(c.cpl) : '—'}</p>
                  <p className="text-sky-600">ROI: {c.roi != null ? `${c.roi.toFixed(1)}%` : '—'}</p>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
