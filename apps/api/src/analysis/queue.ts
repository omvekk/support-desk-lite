import { type JobsOptions, Queue } from 'bullmq';
import { redisConnectionOptions } from '../config/redis-connection.js';

export { redisConnectionOptions } from '../config/redis-connection.js';

export const ticketAnalysisQueueName = 'ticket-ai-analysis' as const;
export const ticketAnalysisJobName = 'analyze-ticket' as const;

export type TicketAnalysisJobData = {
  ticketId: string;
  submissionId: string;
};

export const ticketAnalysisJobDefaults = {
  attempts: 2,
  backoff: { type: 'fixed', delay: 3000 },
  removeOnComplete: { age: 7 * 24 * 60 * 60, count: 500 },
  removeOnFail: { age: 14 * 24 * 60 * 60, count: 1000 },
} satisfies JobsOptions;

export function createTicketAnalysisQueue(redisUrl: string) {
  return new Queue<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>(
    ticketAnalysisQueueName,
    {
      connection: redisConnectionOptions(redisUrl),
      defaultJobOptions: ticketAnalysisJobDefaults,
    },
  );
}
