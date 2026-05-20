import { Queue, type QueueOptions } from 'bullmq';
import { getRedis } from '../shared/utils/redis.js';
import { logger } from '../shared/utils/logger.js';

/**
 * Centralized registry of BullMQ queues. We deliberately keep the queue
 * topology flat (one queue per business concern) so we can scale workers
 * independently and so dead-letter behavior stays per-domain.
 *
 * Job naming convention: `{domain}.{verb}` (e.g. `lead.follow-up-due`).
 */
export const QUEUE_NAMES = {
  LEAD: 'autocrm-lead',
  DEAL: 'autocrm-deal',
  AI: 'autocrm-ai',
  AUTOMATION: 'autocrm-automation',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

const DEFAULT_JOB_OPTIONS: QueueOptions['defaultJobOptions'] = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 24 * 3600, count: 1_000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

const queues = new Map<QueueName, Queue>();

export function getQueue(name: QueueName): Queue {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, {
      connection: getRedis(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
    q.on('error', (err) => logger.error('queue error', { queue: name, error: err.message }));
    queues.set(name, q);
  }
  return q;
}

export async function closeAllQueues(): Promise<void> {
  await Promise.all(Array.from(queues.values()).map((q) => q.close()));
  queues.clear();
}

// ============================================================
// Convenience producers — typed entry points so callers don't
// stringify job names by hand.
// ============================================================

export interface LeadFollowUpDueJob {
  tenantId: string;
  leadId: string;
}

export interface LeadAiScoreJob {
  tenantId: string;
  leadId: string;
}

export interface AiSummaryJob {
  tenantId: string;
  leadId: string;
  requestedBy?: string;
}

export const leadQueue = {
  enqueueFollowUpDue(payload: LeadFollowUpDueJob, delayMs = 0) {
    return getQueue(QUEUE_NAMES.LEAD).add('lead.follow-up-due', payload, { delay: delayMs });
  },
  enqueueAiScore(payload: LeadAiScoreJob) {
    return getQueue(QUEUE_NAMES.LEAD).add('lead.ai-score', payload, {
      jobId: `ai-score:${payload.tenantId}:${payload.leadId}`,
    });
  },
};

export const aiQueue = {
  enqueueSummary(payload: AiSummaryJob) {
    return getQueue(QUEUE_NAMES.AI).add('ai.summary', payload, {
      jobId: `summary:${payload.tenantId}:${payload.leadId}`,
    });
  },
};
