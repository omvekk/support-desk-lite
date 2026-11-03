import './config/load-env.js';
import { createDbClient } from '@repo/db';
import { createTicketAnalyzer } from './analysis/analyzer.js';
import { createTicketAnalysisWorker } from './analysis/worker.js';
import { parseWorkerEnv } from './config/worker-env.js';

if (process.env.BUSINESS_READ_ONLY !== 'false') {
  console.log('Ticket analysis Worker is disabled while business writes are read only.');
} else {
  const workerEnv = parseWorkerEnv(process.env);
  const database = createDbClient(workerEnv.DATABASE_URL);
  const analyze = createTicketAnalyzer({
    apiKey: workerEnv.OPENDESIGN_API_KEY,
    baseURL: workerEnv.OPENDESIGN_API_BASE_URL,
    model: workerEnv.OPENDESIGN_MODEL,
  });
  const worker = createTicketAnalysisWorker({
    database: database.db,
    redisUrl: workerEnv.REDIS_URL,
    businessWritesAllowed: true,
    analyze,
  });

  if (!worker) throw new Error('Ticket analysis Worker did not start in writable mode');

  worker.on('error', () => {
    console.error('Ticket analysis Worker infrastructure error.');
  });
  console.log('Ticket analysis Worker is listening.');

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    await worker.close();
    await database.pool.end();
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}
