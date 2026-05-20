import { Worker, type Processor } from 'bullmq';
import { getRedis } from '../../shared/utils/redis.js';
import { logger } from '../../shared/utils/logger.js';
import { QUEUE_NAMES } from '../queues.js';
import { processLeadJob } from './lead.worker.js';

const workers: Worker[] = [];

function spawn<T>(name: string, processor: Processor<T>): Worker {
  const worker = new Worker(name, processor, {
    connection: getRedis(),
    concurrency: 4,
  });
  worker.on('completed', (job) =>
    logger.info('job completed', { queue: name, name: job.name, id: job.id }),
  );
  worker.on('failed', (job, err) =>
    logger.error('job failed', {
      queue: name,
      name: job?.name,
      id: job?.id,
      attempts: job?.attemptsMade,
      error: err.message,
    }),
  );
  workers.push(worker);
  return worker;
}

/**
 * Boot all BullMQ workers. Called from `bootstrap()` after Redis is up.
 * Workers run in-process for now; once volume justifies it we move them to
 * a dedicated `apps/worker` process. Idempotency on each job ID lets us
 * scale to N instances safely.
 */
export function startWorkers(): Worker[] {
  if (workers.length) return workers;
  spawn(QUEUE_NAMES.LEAD, processLeadJob);
  void import('../../workers/scheduler.js')
    .then(({ registerScheduledJobs }) => registerScheduledJobs())
    .catch((err: Error) => logger.warn('scheduler registration failed', { error: err.message }));
  logger.info('BullMQ workers started', { queues: workers.map((w) => w.name) });
  return workers;
}

export async function stopWorkers(): Promise<void> {
  await Promise.all(workers.map((w) => w.close()));
  workers.length = 0;
}
