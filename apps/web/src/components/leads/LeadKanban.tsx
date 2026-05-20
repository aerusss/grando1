import type { DragEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

const STATUS_LABELS: Record<string, string> = {
  NEW: 'Novo',
  CONTACTED: 'Contatado',
  QUALIFIED: 'Qualificado',
  NEGOTIATING: 'Negociando',
  PROPOSAL_SENT: 'Proposta',
  WON: 'Ganho',
  LOST: 'Perdido',
};

export interface KanbanCard {
  id: string;
  name: string;
  source?: string;
  phone?: string;
}

export interface KanbanColumn {
  key: string;
  title: string;
  total: number;
  items: KanbanCard[];
}

interface LeadKanbanProps {
  columns: KanbanColumn[];
  mode?: 'leads' | 'deals';
}

export function LeadKanban({ columns, mode = 'leads' }: LeadKanbanProps) {
  const qc = useQueryClient();

  const moveMutation = useMutation({
    mutationFn: (payload: { itemId: string; toColumn: string }) =>
      apiPost('/pipeline/move', {
        mode,
        itemId: payload.itemId,
        ...(mode === 'leads'
          ? { toStatus: payload.toColumn }
          : { toStage: payload.toColumn }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.pipeline.board(mode) });
      if (mode === 'leads') {
        void qc.invalidateQueries({ queryKey: queryKeys.leads.all() });
      }
    },
  });

  const onDragStart = (e: DragEvent, cardId: string) => {
    e.dataTransfer.setData('text/plain', cardId);
  };

  const onDrop = (e: DragEvent, toStatus: string) => {
    e.preventDefault();
    const cardId = e.dataTransfer.getData('text/plain');
    if (!cardId) return;
    moveMutation.mutate({ itemId: cardId, toColumn: toStatus });
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-4 min-h-[420px]">
      {columns.map((col) => (
        <div
          key={col.key}
          className="min-w-[240px] shrink-0 rounded-lg border border-slate-200 bg-slate-50/80 flex flex-col"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, col.key)}
        >
          <div className="px-3 py-2 border-b border-slate-200 flex justify-between items-center bg-white rounded-t-lg">
            <span className="text-sm font-semibold text-slate-800">
              {col.title || STATUS_LABELS[col.key] || col.key}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">{col.total}</span>
          </div>
          <div className="p-2 space-y-2 flex-1">
            {col.items.map((item) => (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => onDragStart(e, item.id)}
                className="rounded-md border border-slate-200 bg-white p-2.5 text-xs shadow-sm cursor-grab active:cursor-grabbing hover:border-sky-300 transition-colors"
              >
                <p className="font-medium text-slate-900">{item.name}</p>
                {item.source && <p className="text-slate-500 mt-1">{item.source}</p>}
                {item.phone && <p className="text-slate-400 mt-0.5">{item.phone}</p>}
              </div>
            ))}
            {col.items.length === 0 && (
              <p className="text-[11px] text-slate-400 text-center py-4">Arraste leads aqui</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}


