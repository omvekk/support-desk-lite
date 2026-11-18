import './config/load-env.js';
import { createDbClient } from '@repo/db';
import { createTicketBasicAnalyzer, createTicketReplyAnalyzer } from './analysis/analyzer.js';
import {
  createDefaultTicketAnalysisRuntime,
  createTicketAnalysisWorker,
} from './analysis/worker.js';
import { parseWorkerEnv } from './config/worker-env.js';
import { createKnowledgeEmbedder } from './knowledge/embedding.js';
import { createKnowledgeIndexWorker } from './knowledge/index-worker.js';

if (process.env.BUSINESS_READ_ONLY !== 'false') {
  console.log(
    'Analysis and knowledge index Workers are disabled while business writes are read only.',
  );
} else {
  const workerEnv = parseWorkerEnv(process.env);
  const database = createDbClient(workerEnv.DATABASE_URL);
  const analyzeBasic = createTicketBasicAnalyzer({
    apiKey: workerEnv.OPENDESIGN_API_KEY,
    baseURL: workerEnv.OPENDESIGN_API_BASE_URL,
    model: workerEnv.OPENDESIGN_MODEL,
  });
  const analyzeReply = createTicketReplyAnalyzer({
    apiKey: workerEnv.OPENDESIGN_API_KEY,
    baseURL: workerEnv.OPENDESIGN_API_BASE_URL,
    model: workerEnv.OPENDESIGN_MODEL,
  });
  const embed = createKnowledgeEmbedder({
    apiKey: workerEnv.QWEN_EMBEDDING_API_KEY,
    baseURL: workerEnv.QWEN_EMBEDDING_BASE_URL,
    model: workerEnv.QWEN_EMBEDDING_MODEL,
  });
  const ticketAnalysisRuntime = createDefaultTicketAnalysisRuntime({
    database,
    analyzeBasic,
    analyzeReply,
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
