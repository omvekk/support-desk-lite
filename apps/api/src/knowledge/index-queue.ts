import { type JobsOptions, Queue, type RedisOptions } from 'bullmq';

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

export function redisConnectionOptions(redisUrl: string): RedisOptions {
  const url = new URL(redisUrl);
  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new Error('REDIS_URL must use redis:// or rediss://');
  }
  const database = url.pathname.slice(1);
  if (database && !/^\d+$/.test(database)) throw new Error('REDIS_URL database must be numeric');
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(database ? { db: Number(database) } : {}),
    maxRetriesPerRequest: null,
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

export function createKnowledgeIndexQueue(redisUrl: string) {
  return new Queue<KnowledgeIndexJobData, void, typeof knowledgeIndexJobName>(
    knowledgeIndexQueueName,
    {
      connection: redisConnectionOptions(redisUrl),
      defaultJobOptions: knowledgeIndexJobDefaults,
    },
  );
}
