import { getQueue, QUEUE_NAMES } from '../jobs/queues.js';
import { logger } from '../shared/utils/logger.js';

/** Registers BullMQ repeatable jobs (cron). */
export async function registerScheduledJobs(): Promise<void> {
  const leadQ = getQueue(QUEUE_NAMES.LEAD);

  await leadQ.add(
    'cron.ai-scoring',
    { type: 'daily-rescore' },
    { repeat: { pattern: '0 8 * * *' }, jobId: 'cron-ai-scoring' },
  );

  await leadQ.add(
    'cron.vehicle-alert',
    { type: 'vehicle-stopped' },
    { repeat: { pattern: '0 9 * * *' }, jobId: 'cron-vehicle-alert' },
  );

  await leadQ.add(
    'cron.financial-reminder',
    { type: 'financial-due' },
    { repeat: { pattern: '0 7 * * *' }, jobId: 'cron-financial-reminder' },
  );

  await leadQ.add(
    'cron.follow-up-check',
    { type: 'follow-up-due' },
    { repeat: { pattern: '0 8 * * *' }, jobId: 'cron-follow-up' },
  );

  logger.info('BullMQ scheduled jobs registered');
}
