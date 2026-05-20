import type { Job } from 'bullmq';
import { prisma } from '@autocrm/database';
import { logger } from '../../shared/utils/logger.js';
import type { LeadAiScoreJob, LeadFollowUpDueJob } from '../queues.js';

/**
 * Lead-domain job processor. Each job name corresponds to a method below.
 * Keep these handlers small and idempotent — BullMQ retries on failure so
 * any side effect must be safe to repeat.
 */
type CronJobData = { type: string };

export async function processLeadJob(
  job: Job<LeadFollowUpDueJob | LeadAiScoreJob | CronJobData>,
): Promise<unknown> {
  if (job.name.startsWith('cron.')) {
    const { type } = job.data as CronJobData;
    if (type === 'vehicle-stopped') {
      const { runVehicleAlertSweep } = await import('../../workers/vehicle-alert.worker.js');
      await runVehicleAlertSweep();
      return { ok: true };
    }
    if (type === 'financial-due') {
      const { runFinancialReminderSweep } = await import('../../workers/financial-reminder.worker.js');
      await runFinancialReminderSweep();
      return { ok: true };
    }
    if (type === 'follow-up-due') {
      const { runFollowUpCheck } = await import('../../workers/follow-up-check.worker.js');
      await runFollowUpCheck();
      return { ok: true };
    }
    return { ok: true, skipped: type };
  }

  switch (job.name) {
    case 'lead.follow-up-due':
      return handleFollowUpDue(job as Job<LeadFollowUpDueJob>);
    case 'lead.ai-score':
      return handleAiScore(job as Job<LeadAiScoreJob>);
    default:
      logger.warn('unknown lead job', { name: job.name, id: job.id });
      return null;
  }
}

/**
 * Placeholder: when a lead has no interaction in N hours we mark it as
 * `CONTACTED → needs-follow-up`. Full implementation will fire an in-app
 * notification + trigger the `lead.follow-up.due` automation in n8n.
 */
async function handleFollowUpDue(job: Job<LeadFollowUpDueJob>) {
  const { tenantId, leadId } = job.data;
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, tenantId, isArchived: false },
    select: { id: true, status: true, nextFollowUp: true, assigneeId: true },
  });
  if (!lead) return { skipped: true, reason: 'lead not found or archived' };

  // TODO(sprint-2 follow-up): emit notification + n8n automation
  logger.info('follow-up due check', { tenantId, leadId, status: lead.status });
  return { ok: true };
}

/**
 * Placeholder for the Claude-based scoring job. Full implementation lands
 * together with `S2-P06` (AI summary) so we share the Anthropic client
 * setup and the per-tenant quota counter.
 */
async function handleAiScore(job: Job<LeadAiScoreJob>) {
  const { tenantId, leadId } = job.data;
  try {
    const { aiService } = await import('../../modules/ai/ai.service.js');
    const result = await aiService.scoreLead(tenantId, leadId);
    return { ok: true, score: result.score, classification: result.classification };
  } catch (err) {
    const msg = (err as Error).message;
    if (msg.includes('AI_NOT_CONFIGURED') || msg.includes('ANTHROPIC')) {
      logger.info('ai-score skipped — AI not configured', { tenantId, leadId });
      return { ok: true, skipped: true };
    }
    throw err;
  }
}
