import './config/load-env.js';
import { createDbClient } from '@repo/db';
import {
  createDefaultTicketAnalysisRuntime,
  createTicketAnalysisWorker,
} from './analysis/worker.js';
import { parseWorkerEnv } from './config/worker-env.js';
import { createKnowledgeEmbedder } from './knowledge/embedding.js';
import { createKnowledgeIndexWorker } from './knowledge/index-worker.js';
import { createApiKeyCipher, decodeApiKeyEncryptionKey } from './providers/api-key-cipher.js';
import { createPublicOutboundFetch } from './providers/public-outbound-fetch.js';
import { createAnalysisProviderResolver } from './providers/resolve-analysis-provider.js';

if (process.env.BUSINESS_READ_ONLY !== 'false') {
  console.log(
    'Analysis and knowledge index Workers are disabled while business writes are read only.',
  );
} else {
  const workerEnv = parseWorkerEnv(process.env);
  const database = createDbClient(workerEnv.DATABASE_URL);
  const apiKeyCipher = createApiKeyCipher(
    decodeApiKeyEncryptionKey(workerEnv.AI_PROVIDER_ENCRYPTION_KEY),
  );
  const outboundFetch = createPublicOutboundFetch();
  const resolveAnalysisProvider = createAnalysisProviderResolver({
    database: database.db,
    cipher: apiKeyCipher,
  });
  const embed = createKnowledgeEmbedder({
    apiKey: workerEnv.QWEN_EMBEDDING_API_KEY,
    baseURL: workerEnv.QWEN_EMBEDDING_BASE_URL,
    model: workerEnv.QWEN_EMBEDDING_MODEL,
  });
  const ticketAnalysisRuntime = createDefaultTicketAnalysisRuntime({
    database,
    resolveAnalysisProvider,
    fetch: outboundFetch,
    embed,
  });
  const ticketAnalysisWorker = createTicketAnalysisWorker({
    database: database.db,
    redisUrl: workerEnv.REDIS_URL,
    businessWritesAllowed: true,
    runtime: ticketAnalysisRuntime,
  });
  const knowledgeIndexWorker = createKnowledgeIndexWorker({
    database: database.db,
    redisUrl: workerEnv.REDIS_URL,
    businessWritesAllowed: true,
    embed,
  });

  if (!ticketAnalysisWorker)
    throw new Error('Ticket analysis Worker did not start in writable mode');
  if (!knowledgeIndexWorker)
    throw new Error('Knowledge index Worker did not start in writable mode');

  ticketAnalysisWorker.on('error', () => {
    console.error('Ticket analysis Worker infrastructure error.');
  });
  knowledgeIndexWorker.on('error', () => {
    console.error('Knowledge index Worker infrastructure error.');
  });
  console.log('Ticket analysis Worker is listening.');
  console.log('Knowledge index Worker is listening.');

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    await Promise.all([ticketAnalysisWorker.close(), knowledgeIndexWorker.close()]);
    await database.pool.end();
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}
