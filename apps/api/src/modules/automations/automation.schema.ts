import { z } from 'zod';

export const automationTriggerEnum = z.enum([
  'NEW_LEAD',
  'LEAD_STATUS_CHANGED',
  'DEAL_STAGE_CHANGED',
  'FOLLOW_UP_DUE',
  'VEHICLE_DAYS_IN_STOCK',
  'FINANCIAL_DUE_DATE',
  'BIRTHDAY',
  'CUSTOM_EVENT',
]);

export const createAutomationSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  trigger: automationTriggerEnum,
  n8nWebhookUrl: z.string().url().optional(),
  isActive: z.boolean().default(true),
});

export const idParamSchema = z.object({ id: z.string().cuid() });

export const internalTriggerSchema = z.object({
  tenantId: z.string().cuid(),
  trigger: automationTriggerEnum,
  entityId: z.string().optional(),
  entityType: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
});
