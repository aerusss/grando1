import { Zap } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAutomations } from '@/hooks/use-automations';

export function AutomationsPage() {
  const { data, isLoading } = useAutomations();
  const items = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automações"
        subtitle="Workflows n8n por gatilho de negócio"
        actions={<Button>Nova automação</Button>}
      />

      {isLoading && <LoadingSkeleton rows={4} />}

      {!isLoading && items.length === 0 && (
        <EmptyState
          icon={Zap}
          title="Nenhuma automação"
          description="Provisione templates após subir o Docker e o n8n."
        />
      )}

      <div className="space-y-3">
        {items.map((a) => (
          <Card key={a.id}>
            <CardContent className="py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900">{a.name}</p>
                <p className="text-xs text-slate-500 mt-1">Gatilho: {a.trigger}</p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className={a.isActive ? 'text-emerald-600' : 'text-slate-400'}>
                  {a.isActive ? 'Ativa' : 'Inativa'}
                </span>
                <span className="text-slate-500 tabular-nums">{a.executionCount} execuções</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
