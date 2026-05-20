import { prisma, type AutomationTrigger } from '@autocrm/database';
import { n8nClient, isN8nConfigured } from '../../config/n8n.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Fan-out automation events to tenant n8n webhooks.
 * Never throws — logs errors and continues.
 */
export async function dispatchAutomationEvent(
  tenantId: string,
  trigger: AutomationTrigger,
  payload: Record<string, unknown>,
): Promise<{ dispatched: number; results: Array<{ automationId: string; ok: boolean }> }> {
  const automations = await prisma.automation.findMany({
    where: {
      tenantId,
      trigger,
      isActive: true,
      n8nWebhookUrl: { not: null },
    },
  });

  const results: Array<{ automationId: string; ok: boolean }> = [];

  for (const auto of automations) {
    if (!auto.n8nWebhookUrl) continue;
    try {
      const body = { tenantId, trigger, ...payload };
      if (isN8nConfigured()) {
        await n8nClient.triggerWebhook(auto.n8nWebhookUrl, body);
      }
      await prisma.automationLog.create({
        data: {
          automationId: auto.id,
          entityId: typeof payload.entityId === 'string' ? payload.entityId : undefined,
          entityType: typeof payload.entityType === 'string' ? payload.entityType : undefined,
          status: 'success',
          details: body as object,
        },
      });
      await prisma.automation.update({
        where: { id: auto.id },
        data: { executedCount: { increment: 1 }, lastRunAt: new Date() },
      });
      results.push({ automationId: auto.id, ok: true });
    } catch (err) {
      logger.warn('automation dispatch failed', {
        automationId: auto.id,
        trigger,
        error: (err as Error).message,
      });
      await prisma.automationLog
        .create({
          data: {
            automationId: auto.id,
            status: 'error',
            details: { error: (err as Error).message },
          },
        })
        .catch(() => undefined);
      results.push({ automationId: auto.id, ok: false });
    }
  }

  return { dispatched: results.filter((r) => r.ok).length, results };
}
