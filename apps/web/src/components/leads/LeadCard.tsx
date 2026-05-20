import type { Lead } from '@autocrm/shared';
import { formatCurrency } from '@autocrm/shared';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { ScoreThermometer } from '@/components/leads/ScoreThermometer';
import { cn } from '@/lib/utils';

interface LeadCardProps {
  lead: Lead;
  onDragStart?: (e: React.DragEvent) => void;
}

export function LeadCard({ lead, onDragStart }: LeadCardProps) {
  const borderColor =
    lead.aiClassification === 'HOT'
      ? 'border-l-red-500'
      : lead.aiClassification === 'WARM'
        ? 'border-l-amber-500'
        : lead.aiClassification === 'COLD'
          ? 'border-l-blue-500'
          : 'border-l-slate-300';

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={cn(
        'rounded-md border border-slate-200 border-l-4 bg-white p-2.5 text-xs shadow-sm cursor-grab active:cursor-grabbing hover:border-sky-300',
        borderColor,
      )}
    >
      <p className="font-medium text-slate-900">{lead.name}</p>
      <p className="text-slate-500 mt-0.5">{lead.phone}</p>
      <div className="mt-2">
        <SourceBadge source={lead.source} />
      </div>
      {lead.budget && (
        <p className="text-slate-600 mt-1 font-medium">{formatCurrency(lead.budget)}</p>
      )}
      {lead.vehicle && (
        <p className="text-slate-400 mt-1 truncate">
          {lead.vehicle.brand} {lead.vehicle.model}
        </p>
      )}
      <div className="mt-2">
        <ScoreThermometer score={lead.aiScore ?? lead.score} classification={lead.aiClassification} />
      </div>
    </div>
  );
}
