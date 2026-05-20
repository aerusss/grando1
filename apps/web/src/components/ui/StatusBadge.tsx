import type { DealStage, LeadStatus, PaymentStatus, VehicleStatus } from '@autocrm/shared';
import {
  getDealStageLabel,
  getLeadStatusColor,
  getLeadStatusLabel,
  getPaymentStatusLabel,
  getVehicleStatusColor,
  getVehicleStatusLabel,
} from '@autocrm/shared';
import { cn } from '@/lib/utils';

type BadgeType = 'vehicle' | 'lead' | 'deal' | 'payment';

interface StatusBadgeProps {
  status: string;
  type: BadgeType;
  className?: string;
}

export function StatusBadge({ status, type, className }: StatusBadgeProps) {
  let label = status;
  let color = '#64748b';

  if (type === 'vehicle') {
    label = getVehicleStatusLabel(status as VehicleStatus);
    color = getVehicleStatusColor(status as VehicleStatus);
  } else if (type === 'lead') {
    label = getLeadStatusLabel(status as LeadStatus);
    color = getLeadStatusColor(status as LeadStatus);
  } else if (type === 'deal') {
    label = getDealStageLabel(status as DealStage);
  } else if (type === 'payment') {
    label = getPaymentStatusLabel(status as PaymentStatus);
  }

  return (
    <span
      className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-white', className)}
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  );
}
