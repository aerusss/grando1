import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import { LeadKanban, type KanbanColumn } from '@/components/leads/LeadKanban';

export function PipelinePage() {
  const [mode, setMode] = useState<'leads' | 'deals'>('leads');

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.pipeline.board(mode),
    queryFn: () =>
      apiGet<{ columns: KanbanColumn[] }>(`/pipeline?mode=${mode}&pageSize=20`).then((r) => r.data),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pipeline</h1>
          <p className="text-slate-500 text-sm mt-1">Kanban de leads e negócios.</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 overflow-hidden text-sm">
          <button
            type="button"
            className={`px-4 py-2 ${mode === 'leads' ? 'bg-sky-600 text-white' : 'bg-white text-slate-600'}`}
            onClick={() => setMode('leads')}
          >
            Leads
          </button>
          <button
            type="button"
            className={`px-4 py-2 ${mode === 'deals' ? 'bg-sky-600 text-white' : 'bg-white text-slate-600'}`}
            onClick={() => setMode('deals')}
          >
            Negócios
          </button>
        </div>
      </div>

      {isLoading && <p className="text-sm text-slate-500">Carregando...</p>}
      {data?.columns && <LeadKanban columns={data.columns} mode={mode} />}
    </div>
  );
}
