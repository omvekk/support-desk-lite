import { createDbClient } from '@repo/db';
import { createTicketAnalysisTestRuntime } from '../src/analysis/ticket-analysis-test-runtime.js';
import { createTicketAnalysisWorker } from '../src/analysis/worker.js';
import { createDeterministicKnowledgeEmbedder } from '../src/knowledge/embedding.js';
import { createKnowledgeIndexWorker } from '../src/knowledge/index-worker.js';
import { createStaticEmbeddingResolver } from '../src/testing/knowledge-embedding-resolver.js';

const databaseUrl = process.env.DATABASE_URL;
const redisUrl = process.env.REDIS_URL;

if (!databaseUrl || !redisUrl) {
  throw new Error('DATABASE_URL and REDIS_URL are required for the Playwright E2E worker.');
}

const database = createDbClient(databaseUrl);
const workerOptions = { lockDuration: 5_000, stalledInterval: 1_000 } as const;

const knowledgeIndexWorker = createKnowledgeIndexWorker({
  database: database.db,
  redisUrl,
  businessWritesAllowed: true,
  resolveEmbedding: createStaticEmbeddingResolver(createDeterministicKnowledgeEmbedder()),
  workerOptions,
});
const deterministicAnalysisProvider = {
  analyzeBasic: async () => ({
    category: 'other' as const,
    priority: 'medium' as const,
    summary: 'E2E deterministic summary.',
  }),
  analyzeReply: async () => ({
    outcome: 'supported' as const,
    suggestedReply: 'Deterministic grounded reply.',
  }),
};
const ticketAnalysisWorker = createTicketAnalysisWorker({
  database: database.db,
  redisUrl,
  businessWritesAllowed: true,
  runtime: createTicketAnalysisTestRuntime({
    loadAnalysisProvider: async () => deterministicAnalysisProvider,
  }),
  workerOptions,
});

if (!knowledgeIndexWorker || !ticketAnalysisWorker) {
  throw new Error('E2E workers could not start in writable mode.');
}

await Promise.all([knowledgeIndexWorker.waitUntilReady(), ticketAnalysisWorker.waitUntilReady()]);
console.log(
  '[e2e-worker] knowledge-index and ticket-analysis workers ready (deterministic runtime)',
);

const shutdown = async () => {
  await knowledgeIndexWorker.close();
  await ticketAnalysisWorker.close();
  await database.pool.end();
};

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());
