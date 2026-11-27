import { type JobsOptions, Queue } from 'bullmq';
import { redisConnectionOptions } from '../config/redis-connection.js';

export { redisConnectionOptions } from '../config/redis-connection.js';

export const knowledgeIndexQueueName = 'knowledge-index' as const;
export const knowledgeIndexJobName = 'index-knowledge-article' as const;

export type KnowledgeIndexJobData = {
  articleId: string;
  publishedRevision: number;
  indexSubmissionId: string;
  activationId: string;
};

export const knowledgeIndexJobDefaults = {
  attempts: 2,
  backoff: { type: 'fixed', delay: 3000 },
  removeOnComplete: { age: 7 * 24 * 60 * 60, count: 500 },
  removeOnFail: { age: 14 * 24 * 60 * 60, count: 1000 },
} satisfies JobsOptions;

export function createKnowledgeIndexQueue(redisUrl: string) {
  return new Queue<KnowledgeIndexJobData, void, typeof knowledgeIndexJobName>(
    knowledgeIndexQueueName,
    {
      connection: redisConnectionOptions(redisUrl),
      defaultJobOptions: knowledgeIndexJobDefaults,
    },
  );
}
