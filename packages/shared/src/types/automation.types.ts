export type AutomationTrigger =
  | 'NEW_LEAD'
  | 'LEAD_STATUS_CHANGED'
  | 'DEAL_STAGE_CHANGED'
  | 'FOLLOW_UP_DUE'
  | 'VEHICLE_DAYS_IN_STOCK'
  | 'CUSTOM_EVENT';

export interface Automation {
  id: string;
  tenantId: string;
  name: string;
  trigger: AutomationTrigger;
  n8nWorkflowId: string | null;
  isActive: boolean;
  lastRunAt: string | null;
  executionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationLog {
  id: string;
  automationId: string;
  status: 'SUCCESS' | 'ERROR' | 'SKIPPED';
  durationMs: number;
  entityType: string | null;
  entityId: string | null;
  errorMessage: string | null;
  createdAt: string;
}
