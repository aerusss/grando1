import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LineChart, Card as TremorCard, Title } from '@tremor/react';
import { Brain, Play, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth.store';

interface SimulationRunRow {
  id: string;
  name: string;
  totalScenarios: number;
  passed: number;
  failed: number;
  warnings: number;
  passRate: number | null;
  avgResponseMs: number | null;
  createdAt: string;
}

export function LearningDashboard() {
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);
  const canRun = role === 'ADMIN' || role === 'MANAGER' || role === 'SUPER_ADMIN';

  const { data: runs, isLoading } = useQuery({
    queryKey: ['learning', 'simulations'],
    queryFn: async () => {
      const res = await api.get<{ data: SimulationRunRow[] }>('/learning/simulations');
      return res.data.data;
    },
    enabled: canRun,
  });

  const simulateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ runId: string }>('/learning/simulate', {
        runName: `Manual ${new Date().toLocaleString('pt-BR')}`,
        maxScenarios: 25,
      });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Simulação concluída');
      void queryClient.invalidateQueries({ queryKey: ['learning'] });
    },
    onError: () => toast.error('Falha ao rodar simulação (verifique API e ANTHROPIC_API_KEY)'),
  });

  const latestRun = runs?.[0];
  const trendData =
    runs
      ?.slice(0, 10)
      .reverse()
      .map((r: SimulationRunRow, i: number) => ({
        run: `Run ${i + 1}`,
        passRate: Number((r.passRate ?? 0).toFixed(1)),
      })) ?? [];

  if (!canRun) {
    return (
      <div className="space-y-4">
        <PageHeader title="Aprendizagem IA" subtitle="Acesso restrito a administradores e gestores" />
        <p className="text-sm text-slate-500">Seu perfil não tem permissão para este módulo.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Aprendizagem IA" subtitle="Qualidade do AutoAssistente" />
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sistema de Aprendizagem"
        subtitle="Simulações, métricas e evolução do assistente"
        actions={
          <button
            type="button"
            disabled={simulateMutation.isPending}
            onClick={() => simulateMutation.mutate()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-60 text-sm font-medium"
          >
            {simulateMutation.isPending ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            Rodar simulação (25 cenários)
          </button>
        }
      />

      {latestRun && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-slate-500">Pass rate</p>
              <p className="text-2xl font-semibold text-emerald-600">
                {(latestRun.passRate ?? 0).toFixed(1)}%
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-slate-500">Cenários</p>
              <p className="text-2xl font-semibold">{latestRun.totalScenarios}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-slate-500">Falhas</p>
              <p className="text-2xl font-semibold text-red-600">{latestRun.failed}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-slate-500">Tempo médio</p>
              <p className="text-2xl font-semibold">{latestRun.avgResponseMs ?? '—'}ms</p>
            </CardContent>
          </Card>
        </div>
      )}

      {trendData.length > 1 && (
        <TremorCard>
          <Title>Evolução do pass rate</Title>
          <LineChart
            className="mt-4 h-52"
            data={trendData}
            index="run"
            categories={['passRate']}
            colors={['violet']}
            valueFormatter={(v) => `${v}%`}
            yAxisWidth={40}
          />
        </TremorCard>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Brain className="w-5 h-5 text-purple-600" />
          <CardTitle className="text-base">Histórico de simulações</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 border-b text-left">
                <th className="py-2 pr-4">Nome</th>
                <th className="py-2 pr-4 text-right">Total</th>
                <th className="py-2 pr-4 text-right">OK</th>
                <th className="py-2 pr-4 text-right">Falhou</th>
                <th className="py-2 pr-4 text-right">Pass rate</th>
                <th className="py-2 text-right">Data</th>
              </tr>
            </thead>
            <tbody>
              {runs?.map((run: SimulationRunRow) => (
                <tr key={run.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-4 font-medium text-slate-900">{run.name}</td>
                  <td className="py-2 pr-4 text-right">{run.totalScenarios}</td>
                  <td className="py-2 pr-4 text-right text-emerald-600">{run.passed}</td>
                  <td className="py-2 pr-4 text-right text-red-600">{run.failed}</td>
                  <td className="py-2 pr-4 text-right">
                    <span
                      className={
                        (run.passRate ?? 0) >= 90
                          ? 'text-emerald-600 font-medium'
                          : (run.passRate ?? 0) >= 75
                            ? 'text-amber-600 font-medium'
                            : 'text-red-600 font-medium'
                      }
                    >
                      {(run.passRate ?? 0).toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2 text-right text-slate-500">
                    {new Date(run.createdAt).toLocaleDateString('pt-BR')}
                  </td>
                </tr>
              ))}
              {!runs?.length && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Nenhuma simulação ainda. Use o botão acima ou{' '}
                    <code className="text-xs bg-slate-100 px-1 rounded">npm run simulate</code> na API.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
