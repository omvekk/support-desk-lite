import { Queue } from 'bullmq';
import { ticketAnalysisQueueName } from '../src/analysis/queue.js';
import { knowledgeIndexQueueName, redisConnectionOptions } from '../src/knowledge/index-queue.js';

const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:56379/0';
const connection = redisConnectionOptions(redisUrl);

for (const name of [knowledgeIndexQueueName, ticketAnalysisQueueName] as const) {
  const queue = new Queue(name, { connection });
  try {
    await queue.obliterate({ force: true });
  } finally {
    await queue.close();
  }
}

console.log('[e2e] obliterated bullmq queues on', redisUrl);
