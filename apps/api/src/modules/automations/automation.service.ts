import { prisma } from '@autocrm/database';
import type { z } from 'zod';
import type { AutomationTrigger } from '@autocrm/database';
import { n8nClient, isN8nConfigured } from '../../config/n8n.js';
import { dispatchAutomationEvent } from './automation-dispatcher.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { logger } from '../../shared/utils/logger.js';
import type { createAutomationSchema, internalTriggerSchema } from './automation.schema.js';

type CreateInput = z.infer<typeof createAutomationSchema>;
type InternalTrigger = z.infer<typeof internalTriggerSchema>;

export class AutomationService {
  async list(tenantId: string) {
    return prisma.automation.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async create(tenantId: string, input: CreateInput) {
    return prisma.automation.create({
      data: {
        tenantId,
        name: input.name,
        description: input.description,
        trigger: input.trigger,
        n8nWebhookUrl: input.n8nWebhookUrl,
        isActive: input.isActive,
      },
    });
  }

  async toggle(tenantId: string, id: string, active: boolean) {
    const row = await prisma.automation.findFirst({ where: { id, tenantId } });
    if (!row) throw new NotFoundError('Automation');
    if (row.n8nWorkflowId && isN8nConfigured()) {
      try {
        if (active) await n8nClient.activateWorkflow(row.n8nWorkflowId);
        else await n8nClient.deactivateWorkflow(row.n8nWorkflowId);
      } catch (err) {
        logger.warn('n8n workflow toggle failed', { id, error: (err as Error).message });
      }
    }
    return prisma.automation.update({
      where: { id },
      data: { isActive: active },
    });
  }

  async remove(tenantId: string, id: string) {
    const row = await prisma.automation.findFirst({ where: { id, tenantId } });
    if (!row) throw new NotFoundError('Automation');
    if (row.n8nWorkflowId && isN8nConfigured()) {
      try {
        await n8nClient.deleteWorkflow(row.n8nWorkflowId);
      } catch {
        /* best-effort */
      }
    }
    await prisma.automation.delete({ where: { id } });
  }

  async logs(tenantId: string, id: string) {
    const row = await prisma.automation.findFirst({ where: { id, tenantId } });
    if (!row) throw new NotFoundError('Automation');
    return prisma.automationLog.findMany({
      where: { automationId: id },
      orderBy: { executedAt: 'desc' },
      take: 50,
    });
  }

  async triggerInternal(input: InternalTrigger) {
    return dispatchAutomationEvent(input.tenantId, input.trigger as AutomationTrigger, {
      entityId: input.entityId,
      entityType: input.entityType,
      ...(input.payload ?? {}),
    });
  }
}

export const automationService = new AutomationService();
