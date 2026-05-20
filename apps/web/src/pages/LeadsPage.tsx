import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import { LeadKanban, type KanbanColumn } from '@/components/leads/LeadKanban';

export function LeadsPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.pipeline.board('leads'),
    queryFn: () => apiGet<{ columns: KanbanColumn[] }>('/pipeline?mode=leads&pageSize=15').then((r) => r.data),
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leads</h1>
          <p className="text-slate-500 text-sm mt-1">Arraste cards entre colunas para atualizar o status.</p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="text-sm text-sky-600 hover:underline"
        >
          Atualizar
        </button>
      </div>

      {isLoading && <p className="text-sm text-slate-500">Carregando pipeline...</p>}
      {error && <p className="text-sm text-red-600">Erro ao carregar leads.</p>}
      {data?.columns && <LeadKanban columns={data.columns} />}
    </div>
  );
}


