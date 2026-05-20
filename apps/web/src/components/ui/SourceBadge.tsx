import type { LeadSource } from '@autocrm/shared';
import { getLeadSourceIcon, getLeadSourceLabel } from '@autocrm/shared';

interface SourceBadgeProps {
  source: LeadSource;
}

export function SourceBadge({ source }: SourceBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs">
      <span>{getLeadSourceIcon(source)}</span>
      {getLeadSourceLabel(source)}
    </span>
  );
}
